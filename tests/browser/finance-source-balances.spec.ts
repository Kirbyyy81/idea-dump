import { expect, test } from '@playwright/test';

const id = '20000000-0000-4000-8000-000000000001';

test.beforeEach(async ({ page }) => {
    await page.route('**/api/finance/reference-data', route => route.fulfill({
        json: { data: { sources: [{ id, name: 'TnG' }], categories: [], tags: [] } },
    }));
});

test('balance cards follow the budget grid and keep their full range across reporting months', async ({ page }, info) => {
    await page.goto('/finance');
    const section = page.getByRole('region', { name: 'Balances today' });
    await expect(page.getByRole('heading', { name: 'Active budgets' })).toBeVisible();
    await expect(section).toHaveCount(0);
    await page.addInitScript((sourceId) => {
        const wallet = { name: 'TnG', balance: '70.00', source_id: sourceId, start_date: '2026-06-05', as_of: '2026-10-02' };
        Object.assign(window, { dashboardBudgetMonths: true, sourceBalances: [
            wallet,
            { ...wallet, name: 'Ryt Bank', balance: '-1000.01', source_id: '20000000-0000-4000-8000-000000000002' },
            { ...wallet, name: 'Future'.repeat(14), balance: '0.00', start_date: '2026-12-01', source_id: '20000000-0000-4000-8000-000000000003' },
        ] });
    }, id);
    await page.goto('/finance?month=2026-10');
    await expect(section).toContainText('RM 70.00');
    await expect(section).toContainText('-RM 1,000.01');
    await expect(section.getByRole('button', { name: /View transactions for Future/ })).toBeDisabled();
    await expect(section.getByRole('meter')).toHaveCount(0);
    const cards = section.getByRole('listitem');
    const top = await cards.evaluateAll(items => items.map(item => item.getBoundingClientRect().top));
    expect(new Set(top).size).toBe(info.project.name === 'mobile' ? 3 : 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await page.getByRole('button', { name: 'Previous month' }).click();
    await expect(page).toHaveURL(/month=2026-09/);
    const link = section.getByRole('link', { name: 'View transactions for TnG' });
    await link.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/finance\/transactions\?/);
    expect(Object.fromEntries(new URL(page.url()).searchParams)).toEqual({
        source_id: id, date_from: '2026-06-05', date_to: '2026-10-02',
    });
});

test('source tracking is opt-in, saves a date, clears it and starts fresh', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-09-21T17:00:00Z'));
    let source = { id, name: 'TnG', filename_aliases: [], ocr_aliases: [], is_archived: false, balance_tracking_start_date: null };
    await page.route('**/api/finance/sources', route => {
        if (route.request().method() === 'GET') return route.fulfill({ json: { data: [source] } });
        source = { ...source, ...route.request().postDataJSON() };
        return route.fulfill({ json: { data: source } });
    });
    await page.goto('/finance/settings?section=sources');
    const edit = page.getByRole('button', { name: 'Edit source TnG' });
    const editor = page.locator('form').filter({ has: page.getByRole('button', { name: 'Save' }) });
    const toggle = editor.getByRole('switch', { name: 'Track balance' });
    const date = editor.getByRole('button', { name: /Tracking start date/ });
    const save = editor.getByRole('button', { name: 'Save' });
    await expect(page.getByRole('switch', { name: 'Track balance' })).not.toBeChecked();
    await edit.click();
    await expect(date).toHaveCount(0);
    await toggle.click();
    await expect(date).toHaveAccessibleName(/22 Sept 2026/);
    await date.click();
    await page.getByRole('button', { name: /Saturday, 5 September 2026/ }).click();
    await save.click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Close' }).click();
    await expect(edit).toBeVisible();
    expect(source.balance_tracking_start_date).toBe('2026-09-05');
    await page.reload();
    await edit.click();
    await expect(date).toHaveAccessibleName(/05 Sept 2026/);
    await toggle.click();
    await save.click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Close' }).click();
    await expect(edit).toBeVisible();
    expect(source.balance_tracking_start_date).toBeNull();
    await edit.click();
    await toggle.click();
    await expect(date).toHaveAccessibleName(/22 Sept 2026/);
    await editor.getByRole('button', { name: 'Cancel' }).click();
    await edit.click();
    await expect(toggle).not.toBeChecked();
});

test('a new source can start in the future without enabling the next source', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-09-21T17:00:00Z'));
    await page.route('**/api/finance/sources', route => {
        const data = route.request().method() === 'GET' ? [] : {
            id, filename_aliases: [], ocr_aliases: [], is_archived: false, ...route.request().postDataJSON(),
        };
        return route.fulfill({ json: { data } });
    });
    await page.goto('/finance/settings?section=sources');
    await page.getByLabel('Name', { exact: true }).fill('Wallet');
    const toggle = page.getByRole('switch', { name: 'Track balance' });
    await toggle.click();
    await page.getByRole('button', { name: /Tracking start date/ }).click();
    await page.getByRole('button', { name: /30 September 2026/ }).click();
    const request = page.waitForRequest(req => req.method() === 'POST' && req.url().endsWith('/api/finance/sources'));
    await page.getByRole('button', { name: 'Add source' }).click();
    expect((await request).postDataJSON()).toMatchObject({ name: 'Wallet', balance_tracking_start_date: '2026-09-30' });
    await page.getByRole('alertdialog').getByRole('button', { name: 'Close' }).click();
    await expect(toggle).not.toBeChecked();
    await page.getByRole('button', { name: 'Edit source Wallet' }).click();
    await expect(page.getByRole('button', { name: /Tracking start date/ })).toHaveAccessibleName(/30 Sept 2026/);
});
