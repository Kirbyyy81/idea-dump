import { expect, test } from '@playwright/test';
import { budgetDetailFixture } from '../fixtures/finance-budgets';
import { tagTransactions } from './finance-tags-fixture';

test.beforeEach(async ({ page }) => {
    await page.route('**/api/finance/reference-data', (route) => route.fulfill({ json: { data: { sources: [], categories: [] } } }));
});

test('dashboard rows share ledger styling without overflow', async ({ page }, testInfo) => {
    if (testInfo.project.name === 'mobile') await page.setViewportSize({ width: 330, height: 700 });
    await page.goto('/finance');
    const rows = page.locator('[data-finance-transaction-row]');
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toHaveAttribute('data-finance-transaction-row', 'summary');
    await expect(rows.first().locator('[data-ledger-category-icon="food"]')).toHaveCount(1);
    await expect(rows.last().locator('[data-ledger-category-icon="income"]')).toHaveCount(1);
    await expect(rows.first()).not.toContainText('Bank');
    await expect(rows.last()).not.toContainText('Unknown source');
    await expect(rows.first()).toContainText('Merchant: Sample cafe');
    await expect(rows.first()).toContainText('-RM 12.30');
    await expect(rows.last()).toContainText('+RM 1,234.56');
    await rows.first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath('dashboard-rows.png') });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
});

test('budget rows keep padded hover targets, amounts and edit links at narrow widths', async ({ page }, testInfo) => {
    if (testInfo.project.name === 'mobile') await page.setViewportSize({ width: 330, height: 700 });
    const detail = budgetDetailFixture();
    detail.transactions.data = [{ id: 'transaction-1', merchant: 'A very long merchant name that should wrap inside this compact row', amount: '999999.99', direction: 'expense', transaction_date: '2026-09-21', source_name: 'Bank', category_name: 'Food' }];
    detail.transactions.total = 1;
    await page.addInitScript((detail) => { (window as unknown as { budgetInitial: unknown }).budgetInitial = { list: { data: [detail.budget], page: 1, page_size: 20, total: 1 }, detail }; }, detail);
    await page.goto('/finance/budgets');
    await page.getByRole('heading', { name: 'Transactions', exact: true }).click();
    const row = page.locator('[data-finance-transaction-row="compact"]');
    await expect(row).toHaveAttribute('href', '/finance/transactions/edit?id=transaction-1&date_from=2026-09-14&date_to=2026-09-20&direction=non_transfer');
    await expect(row).toContainText('-RM 999,999.99');
    await row.hover();
    await expect(row).toHaveCSS('padding-left', '12px');
    await expect(row).toHaveCSS('padding-right', '12px');
    await row.screenshot({ path: testInfo.outputPath('budget-row.png') });
    await page.evaluate(() => { document.documentElement.style.zoom = '2'; });
    await page.screenshot({ path: testInfo.outputPath('budget-row-zoom.png'), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
});

test('review rows keep keyboard selection, duplicate warnings and candidate details', async ({ page }, testInfo) => {
    if (testInfo.project.name === 'mobile') await page.setViewportSize({ width: 330, height: 700 });
    await page.goto('/finance/review');
    const selected = page.getByRole('button', { name: /Alex.*Possible duplicate/ });
    await expect(selected).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Existing transaction', { exact: true })).toBeVisible();
    await expect(page.locator('[data-finance-transaction-row]')).toHaveCount(3);
    await selected.screenshot({ path: testInfo.outputPath('review-row.png') });
    const pending = page.getByRole('button', { name: /Pending merchant.*No amount/ });
    await pending.focus();
    await page.keyboard.press('Enter');
    await expect(pending).toHaveAttribute('aria-pressed', 'true');
    await expect(selected).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByText('Existing transaction', { exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
});

test('ledger double click opens editing while a single click stays on the ledger', async ({ page }) => {
    await page.goto('/finance/transactions');
    const row = page.locator('[data-finance-transaction-row="default"]').filter({ hasText: 'Trip cafe' });
    await row.getByText('Trip cafe', { exact: true }).click();
    await expect(page).toHaveURL(/\/finance\/transactions$/);
    await row.getByText('Trip cafe', { exact: true }).dblclick();
    await expect(page).toHaveURL(`/finance/transactions/edit?id=${tagTransactions[0].id}`);
});

test('ledger three-dot menu still offers editing and deletion without double-click navigation', async ({ page }) => {
    await page.goto('/finance/transactions');
    const trigger = page.getByRole('button', { name: 'Actions for Trip cafe', exact: true });
    await trigger.dblclick();
    await expect(page).toHaveURL(/\/finance\/transactions$/);
    await trigger.click();
    const actions = page.getByRole('group', { name: 'Actions for Trip cafe', exact: true });
    await expect(actions.getByRole('button', { name: 'Delete', exact: true })).toBeVisible();
    await expect(actions.getByRole('link', { name: 'Edit', exact: true })).toHaveAttribute('href', `/finance/transactions/edit?id=${tagTransactions[0].id}`);
    await actions.getByRole('link', { name: 'Edit', exact: true }).click();
    await expect(page).toHaveURL(`/finance/transactions/edit?id=${tagTransactions[0].id}`);
});

test('transaction editor fits a laptop beside the sidebar and stacks on narrow screens', async ({ page }, info) => {
    const desktop = info.project.name === 'desktop';
    await page.setViewportSize(desktop ? { width: 1280, height: 720 } : { width: 330, height: 700 });
    const transaction = { ...tagTransactions[1], merchant: 'PINDUODUO', amount: 4.31, category_id: 'shopping' };
    await page.addInitScript(value => { Object.assign(window, { transactionInitial: [value] }); }, transaction);
    await page.route('**/api/finance/reference-data', route => route.fulfill({ json: { data: {
        sources: [{ id: transaction.source_id, name: 'TnG' }], categories: [{ id: 'shopping', name: 'Shopping' }], tags: [],
    } } }));
    await page.goto('/finance/transactions/edit?id=' + transaction.id);
    // The browser fixture omits the app shell. Reserve its expanded sidebar and outer padding.
    if (desktop) await page.addStyleTag({ content: 'body { padding: 26px 26px 26px 262px; }' });
    const save = page.getByRole('button', { name: 'Save changes' });
    await expect(save).toBeVisible();
    const direction = (await page.locator('#edit-direction').boundingBox())!;
    const source = (await page.locator('#edit-source').boundingBox())!;
    if (desktop) {
        expect(source.y).toBeCloseTo(direction.y);
        expect((await page.locator('#edit-notes').boundingBox())!.width).toBeGreaterThan(800);
        await expect(save).toBeInViewport({ ratio: 1 });
        expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
    } else {
        expect(source.y).toBeGreaterThan(direction.y + direction.height);
    }
    await page.screenshot({ path: info.outputPath('transaction-editor.png'), fullPage: true });
    await page.getByRole('switch', { name: 'Is a payee' }).click();
    await expect(page.locator('#edit-payee')).toBeVisible();
    if (desktop) await expect(save).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('Enter in transaction notes validates and saves, and Shift+Enter adds a line', async ({ page }) => {
    const transaction = tagTransactions[0];
    let saved: unknown;
    await page.route('**/api/finance/transactions', async route => {
        expect(route.request().method()).toBe('PUT');
        saved = route.request().postDataJSON();
        await route.fulfill({ json: { data: transaction } });
    });
    await page.goto(`/finance/transactions/edit?id=${transaction.id}`);
    const notes = page.getByRole('textbox', { name: 'Notes', exact: true });
    const amount = page.getByRole('spinbutton', { name: 'Amount' });
    await amount.clear();
    await notes.fill('First line');
    await notes.press('Shift+Enter');
    await page.keyboard.insertText('Second line');
    await expect(notes).toHaveValue('First line\nSecond line');
    expect(saved).toBeUndefined();

    await notes.press('Enter');
    await expect(amount).toBeFocused();
    expect(saved).toBeUndefined();
    await amount.fill('15.50');
    await notes.press('Enter');
    await expect(page).toHaveURL('/finance/transactions');
    expect(saved).toMatchObject({ id: transaction.id, amount: 15.5, notes: 'First line\nSecond line' });
});

test('editing restores the filtered ledger on Back, Cancel and Save', async ({ page }) => {
    const entry = tagTransactions[0];
    await page.route('**/api/finance/transactions', route => route.fulfill({ json: { data: entry } }));
    const filters = new URLSearchParams({
        tag_ids: entry.tags![0].id, tag_mode: 'include', date_from: '2026-09-01', date_to: '2026-09-30',
        direction: 'expense', source_id: entry.source_id, uncategorised: 'true',
    });
    await page.goto('/finance/transactions?' + filters);
    const search = page.getByPlaceholder('Search transactions');
    await search.fill('Trip cafe');
    filters.set('search', 'Trip cafe');
    const checkLedger = async () => {
        await expect(page).toHaveURL(url => url.pathname === '/finance/transactions'
            && url.searchParams.size === filters.size && [...filters].every(([k, v]) => url.searchParams.get(k) === v));
        await expect(search).toHaveValue('Trip cafe');
        await expect(page.getByText('Daily cafe')).toHaveCount(0);
    };
    const edit = async () => {
        await page.getByRole('button', { name: 'Actions for Trip cafe' }).click();
        const actions = page.getByRole('group', { name: 'Actions for Trip cafe' });
        const split = new URL((await actions.getByRole('link', { name: 'Split transaction' }).getAttribute('href'))!, page.url());
        expect(split.searchParams.get('search')).toBe('Trip cafe');
        await actions.getByRole('link', { name: 'Edit' }).click();
    };
    for (const name of ['Back to transactions', 'Cancel']) {
        await edit();
        await page.getByRole('link', { name, exact: true }).click();
        await checkLedger();
    }
    await edit();
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page).toHaveURL(url => url.pathname === '/finance/transactions');
    await page.reload();
    await checkLedger();
    await page.getByText('Trip cafe', { exact: true }).dblclick();
    await expect(page).toHaveURL(url => url.pathname === '/finance/transactions/edit'
        && url.searchParams.get('id') === entry.id && [...filters].every(([k, v]) => url.searchParams.get(k) === v));
});

test('a one-time budget opens the full tagged ledger without expanding the preview', async ({ page }, info) => {
    const detail = budgetDetailFixture();
    const tag = tagTransactions[0].tags![0];
    Object.assign(detail.budget.configuration, {
        cycle_type: 'one_time', start_date: null, tags: [{ ...tag, original_id: tag.id }], tag_ids: [tag.id],
    });
    Object.assign(detail.budget.current_cycle!, { start_date: null, end_date: null });
    detail.transactions.total = 105;
    await page.addInitScript(detail => {
        Object.assign(window, { budgetInitial: { list: { data: [detail.budget], page: 1, page_size: 20, total: 1 }, detail } });
    }, detail);
    await page.goto('/finance/budgets');
    const link = page.getByRole('link', { name: 'View all transactions' });
    await expect(link).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Transactions pagination' })).toBeHidden();
    await link.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('budget-link.png'), scale: 'css' });
    await link.click();
    await expect(page).toHaveURL(url => url.pathname === '/finance/transactions'
        && url.searchParams.get('tag_ids') === tag.id && url.searchParams.get('tag_mode') === 'include'
        && url.searchParams.get('direction') === 'non_transfer' && !url.searchParams.has('date_from') && !url.searchParams.has('date_to'));
    if (info.project.name === 'mobile') await page.getByRole('button', { name: /^Filters/ }).click();
    await expect(page.getByRole('button', { name: 'Choose filter tags' })).toHaveText('Include · 1');
    await expect(page.getByRole('combobox', { name: 'Ledger transaction type' })).toHaveText('Non-transfers');
    await expect(page.getByRole('combobox', { name: 'Ledger period' })).toHaveText('All time');
});
