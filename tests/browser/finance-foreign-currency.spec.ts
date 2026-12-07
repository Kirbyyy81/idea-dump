import { expect, test } from '@playwright/test';
import { tagTransactions, tripTag } from './finance-tags-fixture';
import { reviewCandidates } from '../fixtures/finance-review';

const travelTag = { ...tripTag, name: 'Travel - Taiwan 2026' };
const plainTag = { ...tripTag, id: '10000000-0000-4000-8000-000000000088', name: 'Travel insurance' };
const source = { id: tagTransactions[0].source_id, name: 'Bank' };
const foreign = { foreign_amount: '1600', foreign_currency: 'TWD' };
const transaction = { ...tagTransactions[0], ...foreign, amount: 200.76, tags: [travelTag] };

test.beforeEach(async ({ page }) => {
    await page.route('**/api/finance/reference-data', route => route.fulfill({
        json: { data: { sources: [source], categories: [], tags: [travelTag, plainTag] } },
    }));
    await page.route('**/api/finance/share-batches/active', route => route.fulfill({ json: { data: null } }));
});

test('manual entry opens foreign fields only for a travel tag and saves both amounts', async ({ page }) => {
    let body: Record<string, unknown> | undefined;
    await page.route('**/api/finance/transactions', async route => {
        body = route.request().postDataJSON();
        await route.fulfill({ json: { data: transaction } });
    });
    await page.goto('/finance/add');
    await page.getByRole('button', { name: 'Manual', exact: true }).click();
    await page.getByRole('combobox', { name: 'Transaction source' }).click();
    await page.getByRole('option', { name: 'Bank', exact: true }).click();
    await page.getByRole('spinbutton', { name: 'Amount' }).fill('200.76');
    await page.getByRole('button', { name: 'Choose tags', exact: true }).click();
    await page.getByRole('button', { name: plainTag.name, exact: true }).click();
    await expect(page.getByLabel('Foreign amount', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: travelTag.name, exact: true }).click();
    await page.keyboard.press('Escape');
    await page.getByLabel('Foreign currency', { exact: true }).fill('twd');
    await page.getByRole('button', { name: 'Add transaction', exact: true }).click();
    await expect(page.getByLabel('Foreign amount', { exact: true })).toBeFocused();
    expect(body).toBeUndefined();
    await page.getByLabel('Foreign amount', { exact: true }).fill('1600.00');
    await expect(page.getByText('TWD 1,600.00 · 1 TWD = MYR 0.125475')).toBeVisible();
    const notes = page.getByRole('textbox', { name: 'Notes', exact: true });
    await notes.fill('Lunch on the trip');
    await notes.press('Enter');
    await expect.poll(() => body).toMatchObject({ ...foreign, amount: 200.76, notes: 'Lunch on the trip', tag_ids: [travelTag.id, plainTag.id].sort() });
});

test('ledger groups source, category and tags and shows the MYR charge, with foreign details in the editor', async ({ page }, info) => {
    const tagged = { ...transaction, finance_source: source, category: {
        id: '10000000-0000-4000-8000-000000000099', name: 'Shopping', is_archived: false,
    } };
    await page.addInitScript(rows => { Object.assign(window, { transactionInitial: rows }); }, [tagged]);
    await page.goto('/finance/transactions');
    const row = page.locator('[data-finance-transaction-row="default"]');
    const chips = row.getByRole('group', { name: 'Transaction metadata' }).locator(':scope > span');
    await expect(chips).toHaveText(['Bank', 'Shopping', travelTag.name]);
    await expect(chips.last().locator('svg[aria-hidden="true"]')).toBeVisible();
    const categoryBackground = await chips.nth(1).evaluate(chip => getComputedStyle(chip).backgroundColor);
    await expect(chips.last()).toHaveCSS('background-color', categoryBackground);
    if (info.project.name === 'desktop') {
        const boxes = await Promise.all([0, 1, 2].map(index => chips.nth(index).boundingBox()));
        expect(boxes.map(box => box?.y)).toEqual([boxes[0]?.y, boxes[0]?.y, boxes[0]?.y]);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await expect(row.getByText(/RM\s*200\.76/)).toBeVisible();
    await expect(row).not.toContainText('TWD');
    await page.goto('/finance/transactions/edit?id=' + transaction.id);
    await expect(page.getByText('TWD 1,600.00 · 1 TWD = MYR 0.125475')).toBeVisible();
});

test('edit preserves the saved conversion when removing the travel tag', async ({ page }) => {
    let body: Record<string, unknown> | undefined;
    await page.addInitScript(rows => { Object.assign(window, { transactionInitial: rows }); }, [transaction]);
    await page.route('**/api/finance/transactions', async route => {
        body = route.request().postDataJSON();
        await route.fulfill({ json: { data: { ...transaction, tags: [] } } });
    });
    await page.goto('/finance/transactions/edit?id=' + transaction.id);
    await expect(page.getByLabel('Foreign amount', { exact: true })).toHaveValue('1600');
    await page.getByRole('button', { name: 'Choose tags', exact: true }).click();
    await page.getByRole('button', { name: travelTag.name, exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByLabel('Foreign amount', { exact: true })).toHaveCount(0);
    await expect(page.getByText('TWD 1,600.00 · 1 TWD = MYR 0.125475')).toBeVisible();
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect.poll(() => body?.tag_ids).toEqual([]);
    expect(body).not.toHaveProperty('foreign_amount');
    expect(body).not.toHaveProperty('foreign_currency');
});

test('edit explicitly clears both visible values', async ({ page }) => {
    let body: Record<string, unknown> | undefined;
    await page.addInitScript(rows => { Object.assign(window, { transactionInitial: rows }); }, [transaction]);
    await page.route('**/api/finance/transactions', async route => {
        body = route.request().postDataJSON();
        await route.fulfill({ json: { data: transaction } });
    });
    await page.goto('/finance/transactions/edit?id=' + transaction.id);
    await page.getByLabel('Foreign amount', { exact: true }).clear();
    await page.getByLabel('Foreign currency', { exact: true }).clear();
    await page.getByLabel('Foreign currency', { exact: true }).press('Enter');
    await expect.poll(() => body).toMatchObject({ foreign_amount: null, foreign_currency: null });
});

for (const selection of ['Enter', 'click'] as const) {
    test(`jumps to and selects a travel tag in the editor with ${selection} without submitting the form`, async ({ page }) => {
        let body: Record<string, unknown> | undefined;
        await page.addInitScript(rows => { Object.assign(window, { transactionInitial: rows }); }, [
            { ...transaction, tags: [], foreign_amount: null, foreign_currency: null },
        ]);
        await page.route('**/api/finance/transactions', async route => {
            body = route.request().postDataJSON();
            await route.fulfill({ json: { data: transaction } });
        });
        await page.goto('/finance/transactions/edit?id=' + transaction.id);
        const picker = page.getByRole('button', { name: 'Choose tags', exact: true });
        await picker.click();
        await page.keyboard.press('t');
        await page.keyboard.press('r');
        const option = page.getByRole('button', { name: travelTag.name, exact: true });
        if (selection === 'Enter') await page.keyboard.press('Enter');
        else await option.click();
        await expect(option).toHaveAttribute('aria-pressed', 'true');
        await page.keyboard.press('Escape');
        await expect(page.getByLabel('Selected tags')).toContainText(travelTag.name);
        await expect(page.getByLabel('Foreign amount', { exact: true })).toBeVisible();
        expect(body).toBeUndefined();
        await page.getByRole('button', { name: 'Save changes', exact: true }).click();
        await expect.poll(() => body?.tag_ids).toEqual([travelTag.id]);
    });
}

for (const intakeSource of ['notification', 'screenshot'] as const) {
    test(`review shows and saves detected foreign details for a ${intakeSource}`, async ({ page }) => {
        let body: Record<string, unknown> | undefined;
        const candidate = { ...reviewCandidates[0], duplicate_transaction: null, duplicate_outcome: 'none' as const,
            duplicate_signals: [], duplicate_explanation: null,
            payload: { ...reviewCandidates[0].payload, source_id: source.id, amount: 200.76,
                duplicate_transaction_id: null, payee_name: null, ...foreign },
            intake: { source: intakeSource } };
        await page.addInitScript(rows => { Object.assign(window, { reviewInitial: rows }); }, [candidate]);
        await page.route('**/api/finance/review', async route => {
            body = route.request().postDataJSON();
            await route.fulfill({ json: { success: true } });
        });
        await page.goto('/finance/review');
        await expect(page.getByLabel('Foreign currency', { exact: true })).toHaveValue('TWD');
        await expect(page.getByLabel('Foreign amount', { exact: true })).toHaveValue('1600');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
        const notes = page.getByRole('textbox', { name: 'Notes', exact: true });
        await notes.fill('Checked the charge');
        await notes.press('Enter');
        await expect.poll(() => body).toMatchObject({ ...foreign, action: 'confirm', amount: 200.76, notes: 'Checked the charge' });
    });

    test(`review hides foreign fields for a ${intakeSource} without detected foreign details`, async ({ page }) => {
        const candidate = { ...reviewCandidates[0], duplicate_transaction: null, duplicate_outcome: 'none' as const,
            duplicate_signals: [], duplicate_explanation: null,
            payload: { ...reviewCandidates[0].payload, source_id: source.id, duplicate_transaction_id: null,
                payee_name: null, foreign_currency: null, foreign_amount: null },
            intake: { source: intakeSource } };
        await page.addInitScript(rows => { Object.assign(window, { reviewInitial: rows }); }, [candidate]);
        await page.goto('/finance/review');
        await expect(page.getByRole('spinbutton', { name: 'Amount' })).toBeVisible();
        await expect(page.getByLabel('Foreign currency', { exact: true })).toHaveCount(0);
        await expect(page.getByLabel('Foreign amount', { exact: true })).toHaveCount(0);
    });
}
