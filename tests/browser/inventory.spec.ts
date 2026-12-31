import { test, expect, type Page } from '@playwright/test';
import { inventoryFixture, inventoryIds as id } from '../fixtures/inventory';
import type { InventoryData, InventoryMutation } from '../../lib/types';

async function setup(page: Page, initial: InventoryData = structuredClone(inventoryFixture)) {
    const data = initial;
    const commands: InventoryMutation[] = [];
    let failNext = false;
    await page.addInitScript((fixture) => { (window as unknown as { inventoryInitial: InventoryData }).inventoryInitial = fixture; }, data);
    await page.route('**/api/inventory', async (route) => {
        if (route.request().method() === 'GET') return route.fulfill({ json: { data } });
        const command = route.request().postDataJSON() as InventoryMutation;
        commands.push(command);
        if (failNext) { failNext = false; return route.fulfill({ status: 503, json: { error: 'Temporary failure. Retry your cart.' } }); }
        let resultId = '16000000-0000-4000-8000-000000000099';
        if (command.action === 'save_product') {
            const { variants, ...product } = command.payload; resultId = product.id;
            data.products = [...data.products.filter((item) => item.id !== product.id), { ...product, revision: product.revision + 1, created_at: '2026-10-05T00:00:00Z' }];
            data.variants = [...data.variants.filter((item) => item.product_id !== product.id), ...variants.map((variant) => ({ ...variant, product_id: product.id }))];
            // Mirror the server's inventory_ensure_taxonomy behaviour.
            let categoryRow = data.categories.find((item) => item.name.toLowerCase() === product.category.trim().toLowerCase());
            if (!categoryRow) { categoryRow = { id: crypto.randomUUID(), name: product.category.trim(), is_archived: false }; data.categories.push(categoryRow); }
            if (product.subcategory?.trim() && !data.subcategories.some((item) => item.category_id === categoryRow.id && item.name.toLowerCase() === product.subcategory!.trim().toLowerCase())) {
                data.subcategories.push({ id: crypto.randomUUID(), category_id: categoryRow.id, name: product.subcategory.trim(), is_archived: false });
            }
        } else if (command.action === 'delete_product') {
            resultId = command.payload.id;
            const removedItems = new Set(data.purchases.filter(item => item.product_id === resultId).map(item => item.id));
            const affectedReceipts = new Set(data.purchases.filter(item => removedItems.has(item.id)).map(item => item.receipt_id));
            data.products = data.products.filter(product => product.id !== resultId);
            data.variants = data.variants.filter(variant => variant.product_id !== resultId);
            data.purchases = data.purchases.filter(item => !removedItems.has(item.id)).map(item => ({ ...item, revision: item.revision + Number(affectedReceipts.has(item.receipt_id)) }));
            data.usages = data.usages.filter(usage => !removedItems.has(usage.purchase_id));
        } else if (command.action === 'receive') {
            resultId = `16000000-0000-4000-8000-${String(100 + commands.length).padStart(12, '0')}`;
            command.payload.lines.forEach((line, index) => {
                const variant = data.variants.find((item) => item.id === line.variant_id)!;
                const product = data.products.find((item) => item.id === variant.product_id)!;
                const purchaseId = `16000000-0000-4000-8000-${String(1000 + commands.length * 100 + index).padStart(12, '0')}`;
                data.purchases.unshift({
                    id: purchaseId, product_id: product.id, variant_id: variant.id, receipt_id: resultId,
                    kind: command.payload.kind, revision: 1, purchased_on: command.payload.purchased_on, currency: 'MYR',
                    finance_transaction_id: null, receipt_created_at: '2026-10-23T00:00:00Z', created_at: '2026-10-23T00:00:00Z',
                    purchased_quantity: line.quantity, original_units: line.quantity * variant.pack_quantity,
                    unopened_units: line.quantity * variant.pack_quantity - line.in_use_quantity,
                    total_paid: line.price === null ? null : line.price * (line.price_mode === 'unit' ? line.quantity : 1),
                    bundle_title: command.payload.bundle_title?.trim() || null,
                    store_name: command.payload.store_name ?? null, order_reference: command.payload.order_reference ?? null,
                    notes: command.payload.notes ?? null,
                    snapshot: { product_name: product.name, variant_label: variant.label, unit: product.unit, item_label: product.item_label,
                        size: variant.size, pack_quantity: variant.pack_quantity, sheets_per_item: variant.sheets_per_item },
                });
                for (let unit = 0; unit < line.in_use_quantity; unit += 1) data.usages.unshift({
                    id: `${purchaseId}-${unit}`, purchase_id: purchaseId, status: 'in_use', started_on: line.started_on,
                    finished_on: null, revision: 1, created_at: '2026-10-23T00:00:00Z',
                });
            });
        } else if (command.action === 'start') {
            const batch = data.purchases.find((item) => item.id === command.payload.purchase_id)!;
            batch.unopened_units -= 1;
            data.usages.unshift({ id: resultId, purchase_id: batch.id, status: 'in_use', started_on: command.payload.started_on, finished_on: null, revision: 1, created_at: '2026-10-05T00:00:00Z' });
        } else if (command.action === 'finish' || command.action === 'edit_usage') {
            const usage = data.usages.find((item) => item.id === command.payload.usage_id)!;
            Object.assign(usage, command.payload, { status: command.action === 'finish' ? 'finished' : usage.status, revision: usage.revision + 1 });
        } else if (command.action === 'edit_purchase') {
            const items = data.purchases.filter((item) => item.receipt_id === command.payload.receipt_id);
            for (const item of items) {
                Object.assign(item, { kind: command.payload.kind, purchased_on: command.payload.purchased_on, revision: item.revision + 1 });
                if (command.payload.finance_transaction_id !== undefined) item.finance_transaction_id = command.payload.finance_transaction_id;
                for (const field of ['bundle_title', 'store_name', 'order_reference', 'notes'] as const) {
                    const value = command.payload[field];
                    if (value !== undefined) item[field] = value?.trim() || null;
                }
            }
            for (const line of command.payload.lines) {
                const item = items.find((item) => item.id === line.purchase_id)!;
                const units = line.quantity * item.snapshot.pack_quantity;
                Object.assign(item, { purchased_quantity: line.quantity, original_units: units, unopened_units: item.unopened_units + units - item.original_units, total_paid: line.total_paid });
            }
        } else if (command.action === 'merge_purchases') {
            const { receipt_id, source_receipt_id, revision } = command.payload;
            const target = data.purchases.find(item => item.receipt_id === receipt_id)!;
            const source = data.purchases.find(item => item.receipt_id === source_receipt_id)!;
            const details = {
                receipt_id, receipt_created_at: target.receipt_created_at, revision: revision + 1,
                bundle_title: target.bundle_title ?? source.bundle_title,
                store_name: target.store_name ?? source.store_name, order_reference: target.order_reference ?? source.order_reference,
                notes: target.notes ?? source.notes, finance_transaction_id: target.finance_transaction_id ?? source.finance_transaction_id,
            };
            data.purchases.filter(item => item.receipt_id === receipt_id || item.receipt_id === source_receipt_id)
                .forEach(item => Object.assign(item, details));
            resultId = receipt_id;
        } else if (command.action === 'delete_purchase') {
            resultId = command.payload.receipt_id;
            data.purchases = data.purchases.filter(item => item.receipt_id !== resultId);
        } else if (command.action === 'link_finance') {
            data.purchases.filter((item) => item.receipt_id === command.payload.receipt_id).forEach((item) => {
                item.finance_transaction_id = command.payload.finance_transaction_id; item.revision += 1;
            });
        }
        return route.fulfill({ json: { data: { id: resultId } } });
    });
    await page.route('**/api/inventory/expenses?*', (route) => route.fulfill({ json: { data: { expenses: [{ id: id.purchase, merchant: 'Essentials shop', amount: 180, transaction_date: '2026-10-01', currency: 'MYR' }], total: 1, page: 1 } } }));
    await page.goto('/inventory');
    await page.getByRole('button', { name: 'Table view', exact: true }).click();
    return { commands, failNext: () => { failNext = true; } };
}
async function choose(page: Page, label: string | RegExp, option: string, inDialog = false) {
    const scope = inDialog ? page.getByRole('dialog') : page;
    await scope.getByRole('combobox', { name: label }).first().click();
    await page.getByRole('option', { name: option, exact: true }).click();
}
test('shelf totals, compact day estimates and details without embedded histories', async ({ page }, info) => {
    const { commands } = await setup(page);
    await page.getByRole('button', { name: 'Table view', exact: true }).click();
    const shampoo = page.getByRole('row', { name: 'Dove Shampoo' });
    await expect(shampoo.getByText('1,250 ml', { exact: true })).toBeVisible();
    await expect(shampoo.getByText('1 in use', { exact: true })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Stock lasts (approx.)', exact: true })).toBeVisible();
    await expect(shampoo.getByRole('cell').nth(3)).toHaveText('100');
    await expect(page.getByRole('row', { name: 'Tissues' }).getByRole('cell', { name: 'No estimate yet' })).toHaveText('-');
    await expect(page.getByRole('row', { name: 'Tissues' }).getByText('10 boxes')).toBeVisible();
    await expect(shampoo.getByText('Dove', { exact: true })).toBeVisible();
    await shampoo.getByRole('button', { name: /View breakdown/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Dove Shampoo', exact: true });
    await expect(dialog.getByText('2 unopened · 1 in use')).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Purchase history', exact: true })).toHaveAttribute('href', `/inventory/purchases?product=${id.shampoo}`);
    await expect(dialog.getByRole('link', { name: 'Usage history', exact: true })).toHaveAttribute('href', `/inventory/usage?product=${id.shampoo}`);
    await expect(dialog.getByRole('button', { name: 'Purchase actions', exact: true })).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: 'Edit dates', exact: true })).toHaveCount(0);
    await expect(dialog.getByLabel('Total price (RM)')).toHaveCount(0);
    expect(commands).toHaveLength(0);
    await page.keyboard.press('Escape'); await expect(dialog).not.toBeVisible();
    await expect(page).toHaveURL(/\/inventory$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('inventory-shelf.png'), fullPage: true });
});
test('receives a multi-item cart and allows retry after a reported failure', async ({ page }) => {
    const state = await setup(page);
    await page.getByRole('link', { name: 'Add stock', exact: true }).first().click();
    await expect(page).toHaveURL(/\/inventory\/add-stock$/);
    await expect(page.getByRole('heading', { name: 'Add stock', exact: true })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await choose(page, 'Product', 'Tissues');
    await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
    let line = page.getByRole('region', { name: 'Cart item 1' });
    await expect(page.getByLabel('Bundle title')).toBeHidden();
    await line.getByLabel('Quantity purchased').fill('2');
    await line.getByLabel('Price (RM)', { exact: true }).fill('15');
    const priceBounds = await line.getByLabel('Price (RM)', { exact: true }).boundingBox();
    const basisBounds = await line.getByRole('combobox', { name: 'Price basis' }).boundingBox();
    expect(Math.abs(priceBounds!.y - basisBounds!.y)).toBeLessThan(2);
    await choose(page, 'Price basis', 'Total');
    await expect(line.getByText(/RM\s*15\.00/)).toBeVisible();
    await choose(page, 'Price basis', 'Per pack');
    await expect(line.getByText(/RM\s*30\.00/)).toBeVisible();
    await expect(line.getByText(/Adds 10 boxes unopened/)).toBeVisible();
    await choose(page, 'Product', 'Dove Shampoo');
    await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
    line = page.getByRole('region', { name: 'Cart item 2' });
    await expect(page.getByLabel('Bundle title')).toHaveJSProperty('required', false);
    await page.getByLabel('Bundle title').fill('Weekend essentials');
    await line.getByLabel('Price (RM)', { exact: true }).fill('18');
    state.failNext();
    await page.getByRole('button', { name: 'Add to shelf', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Temporary failure');
    await expect(page.getByRole('alert').locator('..')).toHaveCSS('position', 'fixed');
    await page.getByRole('button', { name: 'Dismiss notification' }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Cart item 1' })).toBeVisible();
    await page.getByRole('button', { name: 'Add to shelf', exact: true }).click();
    await expect(page).toHaveURL(/\/inventory$/);
    expect(state.commands).toHaveLength(2);
    expect(state.commands[0]).toEqual(state.commands[1]);
    expect(state.commands[0]).not.toHaveProperty('request_id');
    expect(state.commands[0]).toMatchObject({ action: 'receive', payload: { kind: 'purchase', bundle_title: 'Weekend essentials', lines: [{ quantity: 2, price: 15 }, { quantity: 1, price: 18 }] } });
    await page.goto('/inventory/purchases');
    const search = page.getByLabel('Search purchases', { exact: true });
    await search.fill('weekend');
    const receipt = page.getByRole('button', { name: /^Purchase · .*Weekend essentials/ });
    await expect(receipt).toBeVisible();
    await expect(receipt).not.toContainText('Tissues');
    await search.fill('tissues');
    await expect(receipt).toContainText('Tissues');
});
test('names an existing bundle and restores the product preview when cleared', async ({ page }) => {
    await setup(page);
    await page.goto('/inventory/purchases');
    const receipt = page.getByRole('button', { name: /^Purchase · 1 Oct 2026/ });
    const editor = page.getByRole('dialog', { name: 'Edit purchase', exact: true });
    const title = editor.getByLabel('Bundle title');
    const save = editor.getByRole('button', { name: 'Save purchase', exact: true });
    await receipt.dblclick();
    await title.fill('October restock');
    await save.click();
    await expect(receipt).toContainText('October restock');
    await receipt.dblclick();
    await expect(title).toHaveValue('October restock');
    await title.clear();
    await save.click();
    await expect(receipt).toContainText('Dove Shampoo, Tissues');
});
test('creates a product from the receiving cart and adds existing opened stock', async ({ page }) => {
    const { commands } = await setup(page);
    await page.getByRole('link', { name: 'Add stock', exact: true }).first().click();
    await choose(page, 'Product', 'Tissues');
    await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
    await page.getByRole('button', { name: 'New product', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Add product', exact: true })).toBeFocused();
    await page.getByLabel('Product name').fill('Face cleanser');
    await page.getByLabel('Variant 1 name').fill('150 ml bottle');
    await page.getByLabel('Size per item (ml)').fill('150');
    await page.getByRole('button', { name: 'Create product', exact: true }).click();
    await expect(page.getByRole('combobox', { name: 'Product', exact: true })).toBeFocused();
    await expect(page.getByRole('region', { name: 'Cart item 1' }).getByText('Tissues', { exact: true })).toBeVisible();
    await choose(page, 'Stock source', 'Existing stock');
    await page.getByRole('button', { name: 'Clear purchase date' }).click();
    await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
    await page.getByRole('region', { name: 'Cart item 2' }).getByLabel('Items already in use').fill('1');
    await page.getByRole('button', { name: 'Add to shelf', exact: true }).click();
    await expect(page).toHaveURL(/\/inventory$/);
    expect(commands[1]).toMatchObject({ action: 'receive', payload: { kind: 'existing', purchased_on: null,
        lines: [{ variant_id: id.tissuePack, in_use_quantity: 0 }, { price: null, in_use_quantity: 1, started_on: null }] } });
});

test('opens creation pages, returns to the source, and saves a product on its own page', async ({ page }) => {
    const { commands } = await setup(page);
    await page.goto(`/inventory/purchases?product=${id.shampoo}&date=2026-10-01`);
    const filteredPurchases = page.url();
    await page.getByRole('link', { name: 'Add stock', exact: true }).click();
    await expect(page).toHaveURL(/\/inventory\/add-stock\?/);
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page).toHaveURL(filteredPurchases);

    await page.getByRole('link', { name: 'Inventory', exact: true }).click();
    const shampoo = page.getByRole('row', { name: 'Dove Shampoo', exact: true });
    await shampoo.getByRole('button', { name: 'Dove Shampoo actions' }).click();
    await page.getByRole('menuitem', { name: 'Add stock', exact: true }).click();
    await expect(page).toHaveURL(`/inventory/add-stock?product=${id.shampoo}`);
    await page.reload();
    await expect(page.getByRole('combobox', { name: 'Product', exact: true })).toHaveText('Dove Shampoo');
    await page.goBack();
    await expect(page).toHaveURL(/\/inventory$/);

    await page.getByRole('link', { name: 'Add product', exact: true }).click();
    await expect(page).toHaveURL(/\/inventory\/add-product$/);
    await expect(page.getByRole('heading', { name: 'Add product', exact: true, level: 1 })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByLabel('Product name').fill('Face cleanser');
    await page.getByLabel('Variant 1 name').fill('150 ml bottle');
    await page.getByLabel('Size per item (ml)').fill('150');
    await page.getByRole('button', { name: 'Create product', exact: true }).click();
    await expect(page).toHaveURL(/\/inventory$/);
    await expect(page.getByRole('row', { name: 'Face cleanser', exact: true })).toBeVisible();
    expect(commands).toHaveLength(1);
    expect(commands[0]).toMatchObject({ action: 'save_product', payload: { name: 'Face cleanser' } });
});
test('quick actions open from a shelf tag and lead to the receiving cart', async ({ page }, info) => {
    const { commands } = await setup(page);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.goto('/inventory/quick-action');
    const sheet = page.getByRole('dialog', { name: 'Inventory', exact: true });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Start using' })).toBeVisible();
    const box = (await sheet.boundingBox())!;
    const viewport = page.viewportSize()!;
    if (info.project.name === 'mobile') {
        expect(box.y + box.height).toBeCloseTo(viewport.height, 0);
        expect(box.width).toBe(viewport.width);
    } else {
        expect(box.y + box.height / 2).toBeCloseTo(viewport.height / 2, 0);
    }
    await page.screenshot({ path: info.outputPath('quick-actions.png'), scale: 'css' });
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/inventory$/);
    await page.goto('/inventory/quick-action');
    await sheet.getByRole('button', { name: 'Add stock' }).click();
    await expect(page).toHaveURL(/\/inventory\/add-stock$/);
    await expect(page.getByRole('button', { name: 'New product' })).toBeVisible();
    expect(commands).toEqual([]);
});

test('quick actions dismiss from the backdrop without changing stock', async ({ page }) => {
    const { commands } = await setup(page);
    await page.goto('/inventory/quick-action');
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('heading', { name: 'Inventory' }).click();
    await expect(dialog).toBeVisible();
    await page.getByRole('button', { name: 'Dismiss dialog' }).click({ position: { x: 8, y: 8 } });
    await expect(page).toHaveURL(/\/inventory$/);
    expect(commands).toEqual([]);
});

test('quick actions search unopened stock and start one unit only after confirmation', async ({ page }, info) => {
    await page.clock.setFixedTime(new Date('2026-10-03T12:00:00+08:00'));
    const data = structuredClone(inventoryFixture);
    data.purchases.find(item => item.id === id.oldBatch)!.unopened_units = 1;
    data.purchases.find(item => item.id === id.tissueBatch)!.unopened_units = 0;
    const { commands } = await setup(page, data);
    await page.goto('/inventory/quick-action');
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Start using' }).click();
    await expect(dialog.getByText('Tissues')).toHaveCount(0);
    const search = dialog.getByLabel('Search products');
    await search.fill('xyz');
    await expect(dialog.getByText('No matching products.')).toBeVisible();
    await search.fill('dOvE');
    const product = dialog.getByRole('button', { name: /Dove Shampoo.*4 unopened/ });
    await product.click();
    await expect(dialog.getByRole('combobox', { name: 'Purchased item' })).toContainText('1 Aug 2026');
    await dialog.getByRole('button', { name: 'Back' }).click();
    await expect(search).toHaveValue('dOvE');
    await product.click();
    await page.screenshot({ path: info.outputPath('quick-confirm.png'), scale: 'css' });
    expect(commands).toEqual([]);
    await dialog.getByRole('button', { name: 'Start using', exact: true }).click();
    await expect(page).toHaveURL(/\/inventory$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(commands).toEqual([{ action: 'start', payload: { purchase_id: id.oldBatch, started_on: '2026-10-03' } }]);
});

test('quick actions handle empty shelves and can be dismissed without a stock change', async ({ page }) => {
    const { commands } = await setup(page, { ...inventoryFixture, purchases: [], usages: [] });
    await page.goto('/inventory/quick-action');
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Start using' }).click();
    await expect(dialog.getByText('No unopened stock available.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Back' }).click();
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(page).toHaveURL(/\/inventory$/);
    expect(commands).toEqual([]);
});

test('starts a box rather than a multipack and finishes it through usage history', async ({ page }) => {
    const { commands } = await setup(page);
    await page.getByRole('button', { name: 'Tissues actions', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Start using', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Start using', exact: true }).click();
    await expect(page.getByRole('row', { name: 'Tissues' }).getByText('9 boxes')).toBeVisible();
    await page.getByRole('link', { name: 'Usage history', exact: true }).click();
    const usage = page.getByText('Tissues · Five boxes', { exact: true }).locator('..').locator('..');
    await usage.getByRole('button', { name: 'Finished', exact: true }).click();
    await page.getByRole('dialog', { name: 'Finished', exact: true }).getByRole('button', { name: 'Finished', exact: true }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
    expect(commands.map((command) => command.action)).toEqual(['start', 'finish']);
    await page.getByRole('link', { name: 'Inventory', exact: true }).click();
    await expect(page.getByRole('row', { name: 'Tissues' }).getByText('0 in use')).not.toBeVisible();
});
test('links and unlinks an existing Finance expense from purchase history', async ({ page }) => {
    const { commands } = await setup(page);
    await page.getByRole('link', { name: 'Purchases', exact: true }).click();
    await page.getByRole('button', { name: 'Purchase actions', exact: true }).first().click();
    await page.getByRole('menuitem', { name: 'Link Finance expense', exact: true }).click();
    await expect(page.getByText('Essentials shop', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Link', exact: true }).click();
    const review = page.getByRole('dialog', { name: 'Edit purchase', exact: true });
    await expect(review).toBeVisible();
    expect(commands).toHaveLength(0);
    await expect(review.getByText(/Essentials shop.*180/)).toBeVisible();
    await expect(review.getByRole('region', { name: 'Purchase item 1', exact: true }).getByLabel('Line total (RM)')).toHaveValue('54');
    await review.getByRole('button', { name: 'Save purchase', exact: true }).click();
    await expect(page.getByText('Linked to a Finance expense', { exact: true })).not.toBeVisible();
    await expect(page.getByRole('status')).toHaveText('Changes saved.');
    await page.getByRole('button', { name: 'Dismiss notification' }).click();
    await expect(page.getByRole('status')).toHaveCount(0);
    await page.getByRole('button', { name: 'Purchase actions', exact: true }).first().click();
    await page.getByRole('menuitem', { name: 'Change Finance link', exact: true }).click();
    await page.getByRole('button', { name: 'Remove Finance link', exact: true }).click();
    await expect(page.getByText('Linked to a Finance expense', { exact: true })).not.toBeVisible();
    await expect(page.getByRole('status')).toHaveText('Changes saved.');
    expect(commands.map((command) => command.action)).toEqual(['edit_purchase', 'link_finance']);
});

test('expands purchase receipts and opens the editor on double-click', async ({ page }) => {
    const { commands } = await setup(page);
    await page.getByRole('link', { name: 'Purchases', exact: true }).click();
    const receipt = page.getByRole('button', { name: /^Purchase · 1 Oct 2026/ });
    const tissues = page.getByText('Tissues · 2 × Five boxes', { exact: true });
    const editor = page.getByRole('dialog', { name: 'Edit purchase', exact: true });

    await expect(receipt).toHaveAttribute('aria-expanded', 'false');
    await expect(receipt).toHaveAccessibleName(/^Purchase · 1 Oct 2026 Dove Shampoo, Tissues RM\s*94\.00$/);
    await expect(receipt.getByText('Dove Shampoo, Tissues', { exact: true })).toBeVisible();
    await receipt.hover();
    await expect(receipt).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(tissues).toHaveCount(0);
    await receipt.click();
    await expect(receipt).toHaveAttribute('aria-expanded', 'true');
    await expect(tissues).toBeVisible();
    await expect(page.getByText('10 boxes · 100 sheets each', { exact: true })).toBeVisible();
    await expect(page.getByText('Dove Shampoo · 3 × 500 ml bottle', { exact: true })).toBeVisible();
    await expect(page.getByText('1,500 ml', { exact: true })).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: /purchased ×|\/ item|\/ 100 ml/ })).toHaveCount(0);
    await expect(editor).toHaveCount(0);

    await receipt.dblclick();
    await expect(editor.getByRole('region', { name: /^Purchase item/ })).toHaveCount(3);
    await page.keyboard.press('Escape');
    await expect(receipt).toBeFocused();
    await expect(receipt).toHaveAttribute('aria-expanded', 'true');
    await receipt.press('Space');
    await expect(receipt).toHaveAttribute('aria-expanded', 'false');
    await expect(tissues).toHaveCount(0);

    await receipt.dblclick();
    await expect(editor).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(receipt).toHaveAttribute('aria-expanded', 'false');
    expect(commands).toEqual([]);
});

test('finds receipts by item, size, store, and reference without expanding them', async ({ page }) => {
    const fixture = structuredClone(inventoryFixture);
    for (const item of fixture.purchases) {
        if (item.receipt_id === id.purchase) Object.assign(item, { store_name: 'Café Shop', order_reference: 'SP-012' });
    }
    const { commands } = await setup(page, fixture);
    await page.getByRole('link', { name: 'Purchases', exact: true }).click();
    const search = page.getByLabel('Search purchases', { exact: true });
    const receipt = page.getByRole('button', { name: /^Purchase · 1 Oct 2026/ });
    const olderReceipt = page.getByRole('button', { name: /^Purchase · 1 Aug 2026/ });

    await search.fill('  DOVE 250 ML ');
    await expect(receipt).toHaveAttribute('aria-expanded', 'false');
    await expect(receipt.getByText('Dove Shampoo', { exact: true })).toBeVisible();
    await expect(receipt).toContainText('250 ml bottle');
    await expect(olderReceipt).toHaveCount(0);
    await choose(page, 'Product', 'Tissues');
    await expect(page.getByText('No purchases match your filters.')).toBeVisible();
    await choose(page, 'Product', 'All products');
    await search.fill('cafe');
    await expect(receipt).toBeVisible();
    await expect(olderReceipt).toHaveCount(0);
    await search.fill('sp-012');
    await expect(receipt).toContainText('SP-012');
    await expect(olderReceipt).toHaveCount(0);
    await search.clear();
    await expect(olderReceipt).toBeVisible();
    expect(commands).toEqual([]);
});

test('filters purchases by a calendar day and product and restores all dates when cleared', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-10-02T12:00:00+08:00'));
    const fixture = structuredClone(inventoryFixture);
    Object.assign(fixture.purchases.find(item => item.id === id.oldBatch)!, { kind: 'existing', purchased_on: null });
    const { commands } = await setup(page, fixture);
    await page.getByRole('link', { name: 'Purchases', exact: true }).click();
    const dateFilter = page.getByRole('button', { name: /^Purchase date,/ });
    const calendar = page.getByRole('dialog', { name: /^Choose Purchase date/ });
    const receipt = page.getByRole('button', { name: /^Purchase · 1 Oct 2026/ });
    const undated = page.getByRole('button', { name: /^Existing stock · Date unknown/ });
    await expect(dateFilter).toHaveText('All dates');
    await expect(undated).toBeVisible();

    await dateFilter.click();
    await calendar.getByRole('button', { name: 'Thursday, 1 October 2026', exact: true }).click();
    await expect(receipt).toBeVisible();
    await expect(undated).toHaveCount(0);
    await choose(page, 'Product', 'Tissues');
    await page.reload();
    await expect(dateFilter).toHaveText('01 Oct 2026');
    await expect(page.getByRole('combobox', { name: 'Product', exact: true })).toHaveText('Tissues');
    await receipt.click();
    await expect(page.getByText('Tissues · 2 × Five boxes', { exact: true })).toBeVisible();
    await expect(page.getByText(/^Dove Shampoo · \d+ × 500 ml bottle$/)).toHaveCount(0);

    await dateFilter.click();
    await calendar.getByRole('button', { name: 'Friday, 2 October 2026', exact: true }).click();
    await expect(page.getByText('No purchases match your filters.')).toBeVisible();
    await dateFilter.click();
    await calendar.getByRole('button', { name: 'Clear Purchase date', exact: true }).click();
    await expect(dateFilter).toHaveText('All dates');
    await expect(receipt).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/inventory/purchases\\?product=${id.tissues}$`));
    await choose(page, 'Product', 'All products');
    await expect(undated).toBeVisible();
    expect(commands).toEqual([]);
});

test('records order details and permits a freebie despite a recent variant match', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-10-02T12:00:00+08:00'));
    const { commands } = await setup(page);
    await page.getByRole('link', { name: 'Purchases', exact: true }).click();
    await page.getByRole('link', { name: 'Add stock', exact: true }).click();
    const receiptForm = page.getByRole('main');
    await receiptForm.getByText('Order details', { exact: true }).click();
    await receiptForm.getByLabel('Store name').fill('Shopee');
    await receiptForm.getByLabel('Order reference').fill('SP-001');
    await receiptForm.getByLabel('Notes').fill('Included a free sample.');
    await choose(page, 'Product', 'Dove Shampoo');
    await expect(receiptForm.getByRole('status')).toContainText(/Recently received on 1 Oct 2026 · 3 purchased · RM\s*54\.00/);
    await receiptForm.getByRole('button', { name: 'Add to cart', exact: true }).click();
    await expect(receiptForm.getByRole('status')).toContainText('already in the cart');
    await receiptForm.getByLabel('Price (RM)').fill('0');
    await receiptForm.getByRole('button', { name: 'Add to shelf', exact: true }).click();
    const receipt = page.getByRole('button', { name: /^Purchase · 2 Oct 2026/ });
    await expect(receipt).toContainText('Shopee · SP-001');
    await receipt.click();
    await expect(page.getByText('Included a free sample.', { exact: true })).toBeVisible();
    expect(commands[0]).toMatchObject({ action: 'receive', payload: {
        store_name: 'Shopee', order_reference: 'SP-001', notes: 'Included a free sample.', lines: [{ price: 0 }],
    } });

    await receipt.dblclick();
    const editor = page.getByRole('dialog', { name: 'Edit purchase', exact: true });
    await editor.getByText('Order details', { exact: true }).click();
    await expect(editor.getByLabel('Order reference')).toHaveValue('SP-001');
    await editor.getByLabel('Order reference').fill('SP-002');
    await editor.getByRole('button', { name: 'Save purchase', exact: true }).click();
    await expect(receipt).toContainText('Shopee · SP-002');

    await receipt.locator('..').locator('..').getByRole('button', { name: 'Purchase actions' }).click();
    await page.getByRole('menuitem', { name: 'Delete purchase' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete purchase', exact: true }).click();
    await expect(receipt).toHaveCount(0);
    expect(commands.map(command => command.action)).toEqual(['receive', 'edit_purchase', 'delete_purchase']);
});

test('merges split receipts from the editor and prevents deletion after stock has been used', async ({ page }) => {
    const fixture = structuredClone(inventoryFixture);
    const freebie = fixture.purchases.find(item => item.id === id.oldBatch)!;
    Object.assign(freebie, { purchased_on: '2026-10-01', unopened_units: 1, total_paid: 0, notes: 'Free sample' });
    fixture.usages = fixture.usages.filter(usage => usage.purchase_id !== freebie.id);
    const { commands } = await setup(page, fixture);
    await page.getByRole('link', { name: 'Purchases', exact: true }).click();
    const menus = page.getByRole('button', { name: 'Purchase actions', exact: true });
    await expect(menus).toHaveCount(2);
    await menus.first().click();
    await expect(page.getByRole('menuitem', { name: 'Merge purchases', exact: true })).toHaveCount(0);
    await page.getByRole('menuitem', { name: 'Edit purchase', exact: true }).click();
    const editor = page.getByRole('dialog', { name: 'Edit purchase', exact: true });
    const merge = editor.getByRole('button', { name: 'Merge purchases', exact: true });
    const quantity = editor.getByLabel('Quantity purchased').first();
    await quantity.fill('4');
    await expect(merge).toBeDisabled();
    await quantity.fill('3');
    await merge.click();
    await editor.getByRole('button', { name: 'Back to edit', exact: true }).click();
    await expect(merge).toBeFocused();
    await merge.click();
    await editor.getByRole('combobox', { name: 'Purchase to merge into this receipt' }).click();
    await page.getByRole('option', { name: /1 line.*RM\s*0\.00/ }).click();
    await expect(editor.getByText('4 lines in the merged receipt.')).toBeVisible();
    await merge.click();
    await expect(editor.getByRole('region', { name: /^Purchase item/ })).toHaveCount(4);
    await editor.getByText('Order details', { exact: true }).click();
    await expect(editor.getByLabel('Notes')).toHaveValue('Free sample');
    await editor.getByLabel('Notes').fill('Merged order');
    await editor.getByRole('button', { name: 'Save purchase', exact: true }).click();
    await expect(editor).toHaveCount(0);
    await expect(menus).toHaveCount(1);
    await expect(page.getByRole('button', { name: /^Purchase · 1 Oct 2026/ })).toContainText(/RM\s*94\.00/);
    await menus.first().click();
    await page.getByRole('menuitem', { name: 'Delete purchase', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Cannot delete purchase' })).toContainText('stock that has already been used');
    expect(commands).toHaveLength(2);
    expect(commands[0]).toEqual({ action: 'merge_purchases', payload: {
        receipt_id: id.purchase, source_receipt_id: id.oldPurchase, revision: 1, source_revision: 1,
    } });
    expect(commands[1]).toMatchObject({ action: 'edit_purchase', payload: { receipt_id: id.purchase, revision: 2, notes: 'Merged order' } });
});

test('edits size variants while retaining historical quantities', async ({ page }) => {
    const { commands } = await setup(page);
    await page.getByRole('button', { name: 'Dove Shampoo', exact: true }).click();
    await page.getByRole('button', { name: 'Edit product', exact: true }).click();
    await page.getByRole('region', { name: 'Variant 1', exact: true }).getByLabel('Size per item (ml)').fill('450');
    await page.getByRole('button', { name: 'Save product', exact: true }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
    await expect(page.getByRole('row', { name: 'Dove Shampoo' }).getByText('1,250 ml', { exact: true })).toBeVisible();
    expect(commands[0]).toMatchObject({ action: 'save_product', payload: { revision: 1, variants: [{ size: 450 }, { size: 250 }] } });
});

test('offers purchases and normal usage without adjustment controls', async ({ page }) => {
    const { commands } = await setup(page);
    await page.getByRole('button', { name: 'Tissues', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Adjust stock', exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Stock adjustments', exact: true })).toHaveCount(0);
    await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('link', { name: 'Usage history', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Remove', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Finished', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit dates', exact: true })).toHaveCount(2);
    expect(commands).toEqual([]);
});


test('Inventory submodules have persistent routes and browser history', async ({ page }) => {
    await setup(page);
    await expect(page.getByRole('heading', { name: 'Inventory', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'My Shelf', exact: true })).toHaveCount(0);
    await expect(page.locator('a[href="/inventory"]')).toHaveCount(1);
    await page.getByRole('link', { name: 'Purchases', exact: true }).click();
    await expect(page).toHaveURL(/\/inventory\/purchases$/);
    await expect(page.getByRole('heading', { name: 'Purchases', exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Purchases', exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Usage history', exact: true }).click();
    await expect(page).toHaveURL(/\/inventory\/usage$/);
    await expect(page.getByRole('heading', { name: 'Usage history', exact: true })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Purchases', exact: true })).toBeVisible();
    await page.goForward();
    await expect(page.getByRole('heading', { name: 'Usage history', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});


test('subcategories can be added, reused, filtered, and cleared', async ({ page }) => {
    const { commands } = await setup(page);
    await expect(page.getByRole('combobox', { name: 'Subcategory', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Dove Shampoo', exact: true }).click();
    await page.getByRole('button', { name: 'Edit product', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('combobox', { name: 'Subcategory', exact: true })).toHaveText('Shampoo');
    await choose(page, 'Subcategory', 'Add subcategory', true);
    const subcategoryInput = page.getByRole('dialog').getByRole('textbox', { name: 'Subcategory', exact: true });
    await expect(subcategoryInput).toBeFocused();
    await expect(page.getByRole('dialog').getByRole('combobox', { name: 'Subcategory', exact: true })).toHaveCount(0);
    await subcategoryInput.fill('Conditioner');
    await page.getByRole('button', { name: 'Choose existing subcategory', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('combobox', { name: 'Subcategory', exact: true })).toHaveText('Conditioner');
    await page.getByRole('button', { name: 'Save product', exact: true }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
    expect(commands[0]).toMatchObject({ action: 'save_product', payload: { category: 'Hair Care', subcategory: 'Conditioner' } });
    await choose(page, 'Category', 'Hair Care');
    await choose(page, 'Subcategory', 'Conditioner');
    await expect(page.getByRole('row', { name: 'Dove Shampoo' })).toBeVisible();
    await expect(page.getByRole('row', { name: 'Tissues' })).not.toBeVisible();
    await choose(page, 'Category', 'Household');
    await expect(page.getByRole('combobox', { name: 'Subcategory', exact: true })).toHaveText('All subcategories');
    await expect(page.getByRole('row', { name: 'Tissues' })).toBeVisible();
    await page.getByRole('link', { name: 'Add product', exact: true }).click();
    await choose(page, 'Subcategory', 'Conditioner');
    await choose(page, 'Category', 'Add category');
    await page.getByRole('textbox', { name: /^Category/ }).fill('Skin Care');
    await expect(page.getByRole('combobox', { name: 'Subcategory', exact: true })).toHaveText('None');
    await page.getByRole('combobox', { name: 'Subcategory', exact: true }).click();
    await expect(page.getByRole('option', { name: 'Conditioner', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page).toHaveURL(/\/inventory$/);
    await page.keyboard.press('Escape');
    await choose(page, 'Category', 'Hair Care');
    await page.getByRole('button', { name: 'Dove Shampoo', exact: true }).click();
    await page.getByRole('button', { name: 'Edit product', exact: true }).click();
    await choose(page, 'Subcategory', 'None', true);
    await page.getByRole('button', { name: 'Save product', exact: true }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
    expect(commands[1]).toMatchObject({ action: 'save_product', payload: { subcategory: null } });
});

test('edits a complete purchase from product history and preserves usage and Finance links', async ({ page }) => {
    const fixture = structuredClone(inventoryFixture);
    fixture.purchases[0].finance_transaction_id = id.purchase;
    const { commands, failNext } = await setup(page, fixture);
    await page.getByRole('button', { name: 'Dove Shampoo', exact: true }).click();
    await page.getByRole('dialog').getByRole('link', { name: 'Purchase history', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/inventory/purchases\\?product=${id.shampoo}$`));
    await page.getByRole('button', { name: 'Purchase actions', exact: true }).first().click();
    await page.getByRole('menuitem', { name: 'Edit purchase', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit purchase', exact: true });
    await expect(dialog.getByRole('region')).toHaveCount(3);
    const line = dialog.getByRole('region', { name: 'Purchase item 1', exact: true });
    await line.getByLabel('Quantity purchased').fill('4');
    await line.getByLabel('Line total (RM)').fill('68');
    await expect(line.getByText(/1,500 ml unopened after saving/)).toBeVisible();
    failNext();
    await dialog.getByRole('button', { name: 'Save purchase', exact: true }).click();
    await expect(dialog.getByRole('alert')).toBeVisible();
    await expect(line.getByLabel('Line total (RM)')).toHaveValue('68');
    await dialog.getByRole('button', { name: 'Dismiss notification' }).click();
    await dialog.getByRole('button', { name: 'Save purchase', exact: true }).click();
    await expect(dialog).not.toBeVisible();
    expect(commands[0]).toEqual(commands[1]);
    expect(commands[1]).toMatchObject({ action: 'edit_purchase', payload: { receipt_id: id.purchase, revision: 1, lines: [{ purchase_id: id.largeBatch, quantity: 4, total_paid: 68 }, { purchase_id: id.smallBatch }, { purchase_id: id.tissueBatch }] } });
    await page.getByRole('link', { name: 'Back to product', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Dove Shampoo', exact: true })).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByRole('row', { name: 'Dove Shampoo' }).getByText('1,750 ml', { exact: true })).toBeVisible();
    await expect(page.getByRole('row', { name: 'Dove Shampoo' }).getByText('1 in use', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Purchases', exact: true }).click();
    await expect(page.getByText('Linked to a Finance expense', { exact: true })).not.toBeVisible();
    await page.getByRole('button', { name: 'Purchase actions', exact: true }).first().click();
    await page.getByRole('menuitem', { name: 'Edit purchase', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Purchase item 1', exact: true }).getByLabel('Line total (RM)')).toHaveValue('68');
    await page.keyboard.press('Escape');
    expect(commands).toHaveLength(2);
});

test('edits existing stock with unknown price and date', async ({ page }) => {
    const fixture = structuredClone(inventoryFixture);
    fixture.purchases.filter((item) => item.receipt_id === id.purchase).forEach((item) => { item.kind = 'existing'; item.purchased_on = null; });
    fixture.purchases[0].total_paid = null;
    const { commands } = await setup(page, fixture);
    await page.getByRole('link', { name: 'Purchases', exact: true }).click();
    const undated = page.getByRole('region', { name: 'Date unknown', exact: true });
    await expect(undated.getByRole('button', { name: /^Existing stock · Date unknown/ })).toContainText(/RM\s*40\.00Known total/);
    await undated.getByRole('button', { name: 'Purchase actions', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Edit purchase', exact: true }).click();
    const line = page.getByRole('region', { name: 'Purchase item 1', exact: true });
    await expect(line.getByLabel('Line total (RM)')).toHaveValue('');
    await line.getByLabel('Line total (RM)').fill('42');
    await page.getByRole('button', { name: 'Save purchase', exact: true }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
    expect(commands[0]).toMatchObject({ action: 'edit_purchase', payload: { kind: 'existing', purchased_on: null, lines: [{ total_paid: 42 }, { total_paid: 10 }, { total_paid: 30 }] } });
    await expect(page.getByRole('status')).toHaveText('Changes saved.');
});

test('Finance expense loading errors use a toast and keep retry available', async ({ page }) => {
    await setup(page);
    await page.route('**/api/inventory/expenses?*', (route) => route.fulfill({ status: 503, json: { error: 'Could not load expenses.' } }));
    await page.getByRole('link', { name: 'Purchases', exact: true }).click();
    await page.getByRole('button', { name: 'Purchase actions', exact: true }).first().click();
    await page.getByRole('menuitem', { name: 'Link Finance expense', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText('Could not load expenses.');
    await expect(page.getByRole('alert').locator('..')).toHaveCSS('position', 'fixed');
    await page.getByRole('button', { name: 'Dismiss notification' }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await page.getByRole('button', { name: 'Retry', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText('Could not load expenses.');
});

test('a failed refresh after saving shows only an error toast', async ({ page }) => {
    const { commands } = await setup(page);
    await page.getByRole('button', { name: 'Dove Shampoo', exact: true }).click();
    await page.getByRole('button', { name: 'Edit product', exact: true }).click();
    await page.route('**/api/inventory', (route) => route.request().method() === 'GET'
        ? route.fulfill({ status: 503, json: { error: 'Read failed' } }) : route.fallback());
    await page.getByRole('button', { name: 'Save product', exact: true }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
    await expect(page.getByRole('alert')).toContainText('Saved successfully, but the latest stock could not load.');
    await expect(page.getByRole('alert').locator('..')).toHaveCSS('position', 'fixed');
    await expect(page.getByRole('status')).toHaveCount(0);
    expect(commands).toHaveLength(1);
});

test('Finance suggestion can be cancelled or adjusted before a single atomic save', async ({ page }) => {
    const fixture = structuredClone(inventoryFixture);
    fixture.purchases = fixture.purchases.filter((batch) => batch.id === id.largeBatch);
    fixture.purchases = [fixture.purchases[0]];
    const { commands, failNext } = await setup(page, fixture);
    await page.getByRole('link', { name: 'Purchases', exact: true }).click();
    const selectExpense = async () => {
        await page.getByRole('button', { name: 'Purchase actions', exact: true }).click();
        await page.getByRole('menuitem', { name: 'Link Finance expense', exact: true }).click();
        await page.getByRole('button', { name: 'Link', exact: true }).click();
    };
    await selectExpense();
    await expect(page.getByLabel('Line total (RM)')).toHaveValue('180');
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    expect(commands).toHaveLength(0);
    await selectExpense();
    await page.getByLabel('Line total (RM)').fill('42');
    failNext();
    await page.getByRole('button', { name: 'Save purchase', exact: true }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await page.getByRole('button', { name: 'Dismiss notification' }).click();
    await expect(page.getByLabel('Line total (RM)')).toHaveValue('42');
    await page.getByRole('button', { name: 'Save purchase', exact: true }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
    expect(commands[0]).toEqual(commands[1]);
    expect(commands[1]).toMatchObject({ action: 'edit_purchase', payload: { finance_transaction_id: id.purchase, lines: [{ total_paid: 42 }] } });
    await page.getByRole('button', { name: 'Purchase actions', exact: true }).click();
    await expect(page.getByRole('menuitem', { name: 'Change Finance link', exact: true })).toBeVisible();
});

test('table exposes unit prices, pack breakdown and keyboard actions without page overflow', async ({ page }, info) => {
    await setup(page);
    await expect(page.getByRole('columnheader', { name: 'Unit price', exact: true })).toBeVisible();
    const row = page.getByRole('row', { name: 'Tissues', exact: true });
    await expect(row.getByText('Choose reference', { exact: true })).toBeVisible();
    await expect(row.getByText('0 in use')).toHaveCount(0);
    await row.getByRole('button', { name: 'Tissues: unit price details', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Tissues: unit price', exact: true });
    await dialog.getByRole('combobox', { name: 'Reference product / variant', exact: true }).click();
    await page.getByRole('option', { name: /Tissues.*Five boxes.*2026-10-01/ }).click();
    await expect(dialog.getByText(/RM\s*15\.00 \/ pack of 5 boxes/)).toBeVisible();
    await expect(dialog.getByText(/Usual price:/)).toBeVisible();
    await page.screenshot({ path: info.outputPath('inventory-reference-price.png'), fullPage: true });
    await page.keyboard.press('Escape');
    await expect(row.getByText(/RM\s*3\.00 \/ box/)).toBeVisible();
    const trigger = page.getByRole('button', { name: 'Tissues actions', exact: true });
    await trigger.focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitem', { name: 'Add stock', exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});



test('product More menu requires confirmation, supports cancellation and deletes its Inventory history', async ({ page }, info) => {
    const { commands } = await setup(page);
    const row = page.getByRole('row', { name: 'Dove Shampoo', exact: true });
    const more = row.getByRole('button', { name: 'Dove Shampoo actions', exact: true });
    await more.focus();
    await page.keyboard.press('ArrowUp');
    await expect(page.getByRole('menuitem', { name: 'Delete product', exact: true })).toBeFocused();
    await page.keyboard.press('Enter');
    const confirmation = page.getByRole('alertdialog', { name: 'Delete Dove Shampoo?', exact: true });
    await expect(confirmation).toContainText('Linked Finance transactions and other products in the same purchase are kept.');
    await expect(confirmation.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(confirmation).toHaveCount(0);
    await expect(more).toBeFocused();
    expect(commands).toHaveLength(0);
    await more.click();
    await page.getByRole('menuitem', { name: 'Delete product', exact: true }).click();
    await confirmation.screenshot({ path: info.outputPath('delete-product-confirmation.png') });
    await confirmation.getByRole('button', { name: 'Delete product', exact: true }).click();
    await expect(confirmation).toHaveCount(0);
    await expect(row).toHaveCount(0);
    await expect(page.getByRole('row', { name: 'Tissues', exact: true })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveText('Product deleted.');
    await expect(page.getByRole('link', { name: 'Add product', exact: true })).toBeFocused();
    expect(commands).toEqual([{ action: 'delete_product', payload: { id: id.shampoo, revision: 1 } }]);
    await page.goto('/inventory/purchases');
    await page.getByRole('button', { name: /^Purchase · 1 Oct 2026/ }).click();
    await expect(page.getByText(/^Dove Shampoo ·/)).toHaveCount(0);
    await expect(page.getByText('Tissues · 2 × Five boxes', { exact: true })).toBeVisible();
    await page.goto('/inventory/usage');
    await expect(page.getByText('No usage recorded yet.', { exact: true })).toBeVisible();
    await expect(page.getByText(/^Dove Shampoo ·/)).toHaveCount(0);
});

test('failed product deletion keeps the confirmation and product available for retry', async ({ page }) => {
    const state = await setup(page);
    await page.getByRole('button', { name: 'Dove Shampoo actions', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Delete product', exact: true }).click();
    state.failNext();
    const confirmation = page.getByRole('alertdialog');
    await confirmation.getByRole('button', { name: 'Delete product', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Temporary failure');
    await expect(confirmation).toBeVisible();
    await expect(page.getByRole('row', { name: 'Dove Shampoo', exact: true })).toHaveCount(1);
    await confirmation.getByRole('button', { name: 'Delete product', exact: true }).click();
    await expect(confirmation).toHaveCount(0);
    await expect(page.getByRole('row', { name: 'Dove Shampoo', exact: true })).toHaveCount(0);
    expect(state.commands).toHaveLength(2);
});

test('successful deletion stays removed when the inventory refresh fails', async ({ page }) => {
    const state = await setup(page);
    let deleted = false;
    await page.route('**/api/inventory', async route => {
        if (route.request().method() === 'POST') { deleted = true; await route.fallback(); }
        else if (deleted) await route.fulfill({ status: 503, json: { error: 'Refresh unavailable' } });
        else await route.fallback();
    });
    await page.getByRole('button', { name: 'Dove Shampoo actions', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Delete product', exact: true }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete product', exact: true }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByRole('alert')).toContainText('Deleted successfully, but the latest stock could not load.');
    await expect(page.getByRole('row', { name: 'Dove Shampoo', exact: true })).toHaveCount(0);
    expect(state.commands).toHaveLength(1);
});


test('product deletion blocks repeated submissions and dismissal while pending', async ({ page }) => {
    const state = await setup(page);
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    let requests = 0;
    await page.route('**/api/inventory', async route => {
        if (route.request().method() === 'POST') { requests++; await gate; }
        await route.fallback();
    });
    await page.getByRole('button', { name: 'Dove Shampoo actions', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Delete product', exact: true }).click();
    const confirmation = page.getByRole('alertdialog');
    await confirmation.getByRole('button', { name: 'Delete product', exact: true }).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
    await expect.poll(() => requests).toBe(1);
    await expect(confirmation.getByRole('button', { name: 'Cancel', exact: true })).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(confirmation).toBeVisible();
    release();
    await expect(confirmation).toHaveCount(0);
    await expect(page.getByRole('row', { name: 'Dove Shampoo', exact: true })).toHaveCount(0);
    expect(state.commands).toHaveLength(1);
});

test('chosen reference survives a new free purchase and reload, and remains explicitly changeable', async ({ page }) => {
    const { commands } = await setup(page);
    const row = page.getByRole('row', { name: 'Dove Shampoo', exact: true });
    await row.getByRole('button', { name: 'Dove Shampoo: unit price details', exact: true }).click();
    await page.getByRole('dialog').getByRole('combobox', { name: 'Reference product / variant', exact: true }).click();
    await page.getByRole('option', { name: /Dove Shampoo.*500 ml bottle.*2026-08-01/ }).click();
    await page.keyboard.press('Escape');
    await expect(row.getByText(/RM\s*15\.00 \/ bottle/)).toBeVisible();
    await expect(row.getByText(/Dove Shampoo.*500 ml bottle.*500 ml/)).toBeVisible();
    await page.getByRole('link', { name: 'Add stock', exact: true }).first().click();
    await choose(page, 'Product', 'Dove Shampoo');
    await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
    await page.getByRole('region', { name: 'Cart item 1' }).getByLabel('Price (RM)', { exact: true }).fill('0');
    await page.getByRole('button', { name: 'Add to shelf', exact: true }).click();
    await expect(page).toHaveURL(/\/inventory$/);
    await expect(row.getByText('1,750 ml', { exact: true })).toBeVisible();
    await expect(row.getByText(/RM\s*15\.00 \/ bottle/)).toBeVisible();
    expect(commands).toHaveLength(1);
    await page.reload();
    await expect(row.getByText(/RM\s*15\.00 \/ bottle/)).toBeVisible();
    await row.getByRole('button', { name: 'Dove Shampoo: unit price details', exact: true }).click();
    await page.getByRole('dialog').getByRole('combobox', { name: 'Reference product / variant', exact: true }).click();
    await page.getByRole('option', { name: /Dove Shampoo.*RM\s*0\.00/ }).click();
    await page.keyboard.press('Escape');
    await expect(row.getByText(/RM\s*0\.00 \/ bottle/)).toBeVisible();
    await page.reload();
    await expect(row.getByText(/RM\s*0\.00 \/ bottle/)).toBeVisible();
});

test('unavailable reference does not silently choose another purchase', async ({ page }) => {
    await setup(page);
    await page.evaluate(({ owner, product }) => localStorage.setItem(`inventory:unit-price-reference:${owner}:${product}`, 'missing-purchase'), { owner: 'fixture-owner', product: id.shampoo });
    await page.reload();
    const row = page.getByRole('row', { name: 'Dove Shampoo', exact: true });
    await expect(row.getByText('Reference unavailable', { exact: true })).toBeVisible();
    await expect(row.getByText(/RM/)).toHaveCount(0);
    await row.getByRole('button', { name: 'Dove Shampoo: unit price details', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('The selected purchase is unavailable. Choose another reference.');
});

test('price checker searches and compares saved variants, samples and manual totals on one page', async ({ page }, info) => {
    const fixture = structuredClone(inventoryFixture);
    fixture.variants[0] = { ...fixture.variants[0], label: 'Bottle', size: 1000 };
    fixture.variants[1] = { ...fixture.variants[1], label: 'Refill', size: 900 };
    const { commands } = await setup(page, fixture);
    await page.getByRole('link', { name: 'Price checker', exact: true }).click();
    await expect(page).toHaveURL(/\/inventory\/price-check$/);
    await page.getByLabel('Search products').fill('dov');
    await expect(page.getByRole('button', { name: 'Tissues' })).toHaveCount(0);
    await page.getByLabel('Search products').press('Enter');
    await page.getByLabel('Total price after discounts').fill('8');
    await expect(page.getByText(/RM\s*0\.80 per 100 ml/)).toBeVisible();
    await page.getByRole('button', { name: 'Add product', exact: true }).click();
    await expect(page.getByText(/for 1,900 ml/)).toBeVisible();
    await expect(page.getByText(/RM\s*0\.42 per 100 ml/)).toBeVisible();
    await page.getByRole('button', { name: 'Add free amount' }).click();
    await page.getByLabel('Free amount (ml)').fill('100');
    await expect(page.getByText(/for 2,000 ml/)).toBeVisible();
    await expect(page.getByText(/RM\s*0\.40 per 100 ml/)).toBeVisible();
    await expect(page.getByText('Last paid')).toBeHidden();
    await page.getByText('Price history', { exact: true }).click();
    await expect(page.getByText('Last paid')).toBeVisible();
    await expect(page.getByText('Lowest', { exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath('inventory-bundle-checker.png'), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.getByRole('button', { name: 'Enter total amount' }).click();
    await expect(page.getByLabel('Quantity')).toHaveCount(0);
    await page.getByLabel('Total volume (ml)').fill('900');
    await expect(page.getByText(/RM\s*0\.89 per 100 ml/)).toBeVisible();
    await page.getByRole('button', { name: 'Saved variants' }).click();
    await expect(page.getByText(/for 2,000 ml/)).toBeVisible();
    await page.getByRole('button', { name: 'Remove free amount' }).click();
    await page.getByRole('button', { name: 'Remove Bottle', exact: true }).click();
    await page.getByLabel('Quantity').fill('2');
    await expect(page.getByText(/for 1,800 ml/)).toBeVisible();
    await choose(page, 'Variant', 'Bottle (1000 ml)');
    await expect(page.getByText(/for 2,000 ml/)).toBeVisible();
    await page.getByRole('button', { name: 'Product', exact: true }).click();
    await page.getByRole('button', { name: 'Tissues', exact: true }).click();
    await expect(page.getByLabel('Total price after discounts')).toHaveValue('');
    await page.getByLabel('Total price after discounts').fill('15');
    await expect(page.getByText(/for 5 boxes/)).toBeVisible();
    await expect(page.getByText('100 sheets each', { exact: true })).toBeVisible();
    await expect(page.getByText('The same as your usual price.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add product', exact: true })).toHaveCount(0);
    expect(commands).toHaveLength(0);
});

test('manual checker rejects missing and nonpositive totals while keeping free samples valid', async ({ page }) => {
    const { commands } = await setup(page);
    await page.getByRole('link', { name: 'Price checker', exact: true }).click();
    await page.getByRole('button', { name: 'Check without a saved product' }).click();
    const result = page.getByText(/RM\s*[\d,.]+ per (100 ml|100 g|item)/);
    const price = page.getByLabel('Total price after discounts');
    await price.fill('38');
    await expect(result).toHaveCount(0);
    await expect(page.getByText('Enter a total greater than zero.', { exact: true })).toBeVisible();
    for (const total of ['0', '-1', '']) {
        await page.getByLabel('Total volume (ml)').fill(total);
        await expect(result).toHaveCount(0);
    }
    await page.getByLabel('Total volume (ml)').fill('76');
    await expect(result).toContainText(/RM\s*50\.00/);
    await price.fill('0');
    await expect(result).toContainText(/RM\s*0\.00/);
    await price.fill('');
    await expect(result).toHaveCount(0);
    await price.fill('-1');
    await expect(result).toHaveCount(0);
    await choose(page, 'Unit', 'Items');
    await page.getByLabel('Total items').fill('1.5');
    await price.fill('10');
    await expect(result).toHaveCount(0);
    await choose(page, 'Unit', 'Grams (g)');
    await page.getByLabel('Total weight (g)').fill('500');
    await expect(result).toContainText(/RM\s*2\.00 per 100 g/);
    expect(commands).toHaveLength(0);
});

test('price checker opens from a product and returns to its details', async ({ page }) => {
    await setup(page);
    await page.getByRole('button', { name: 'Tissues', exact: true }).click();
    const detail = page.getByRole('dialog', { name: 'Tissues', exact: true });
    await detail.getByRole('link', { name: 'Price checker' }).click();
    await expect(page).toHaveURL('/inventory/price-check?product=' + id.tissues);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Product', exact: true })).toHaveText('Tissues');
    await page.getByRole('link', { name: 'Back to product' }).click();
    await expect(detail).toBeVisible();
});

test('product history keeps context on refresh, Back, return and Close', async ({ page }, info) => {
    const { commands } = await setup(page);
    await page.getByRole('button', { name: 'Dove Shampoo', exact: true }).click();
    const detail = page.getByRole('dialog', { name: 'Dove Shampoo', exact: true });
    await page.screenshot({ path: info.outputPath('inventory-product-details.png'), fullPage: true });
    await detail.getByRole('link', { name: 'Purchase history', exact: true }).click();
    await expect(page.getByRole('combobox', { name: 'Product', exact: true })).toHaveText('Dove Shampoo');
    const receipt = page.getByRole('button', { name: /^Purchase · 1 Oct 2026/ });
    await receipt.click();
    await expect(page.getByText(/^Dove Shampoo · \d+ × 500 ml bottle$/)).toBeVisible();
    await expect(page.getByText('Tissues · 2 × Five boxes', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Purchase actions', exact: true })).toHaveCount(2);
    await page.reload();
    await expect(page.getByRole('combobox', { name: 'Product', exact: true })).toHaveText('Dove Shampoo');
    await page.goBack();
    await expect(detail).toBeVisible();
    await detail.getByRole('link', { name: 'Usage history', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/inventory/usage\\?product=${id.shampoo}$`));
    await expect(page.getByRole('button', { name: 'Edit dates', exact: true })).toHaveCount(2);
    await page.getByRole('button', { name: 'Edit dates', exact: true }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/inventory/usage\\?product=${id.shampoo}$`));
    await page.getByRole('link', { name: 'Back to product', exact: true }).click();
    await expect(detail).toBeVisible();
    await detail.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page).toHaveURL(/\/inventory$/);
    await page.reload();
    await expect(detail).toHaveCount(0);
    await page.getByRole('link', { name: 'Purchases', exact: true }).click();
    await choose(page, 'Product', 'Tissues');
    await receipt.click();
    await expect(page.getByText('Tissues · 2 × Five boxes', { exact: true })).toBeVisible();
    await expect(page.getByText(/^Dove Shampoo · \d+ × 500 ml bottle$/)).toHaveCount(0);
    await choose(page, 'Product', 'All products');
    await expect(page).toHaveURL(/\/inventory\/purchases$/);
    await receipt.click();
    await page.getByRole('button', { name: /^Purchase · 1 Aug 2026/ }).click();
    await expect(page.getByText(/^Dove Shampoo · \d+ × 500 ml bottle$/)).toHaveCount(2);
    expect(commands).toHaveLength(0);
});
