import { expect, test } from '@playwright/test';

const id = '52000000-0000-4000-8000-000000000001';
const category = '52000000-0000-4000-8000-000000000002';

test('resolves conflicting categories, pauses learning and forgets with confirmation', async ({ page }, info) => {
    if (info.project.name === 'mobile') await page.setViewportSize({ width: 330, height: 800 });
    await page.route('**/api/finance/reference-data', route => route.fulfill({ json: { data: {
        sources: [], categories: [{ id: category, name: 'Food' }],
    } } }));
    await page.route('**/api/finance/rules', route => route.fulfill({ json: { data: [], learning: { availability: 'never_run' } } }));
    let rows = [{ id, party_kind: 'merchant', party_name: 'Corner Cafe', direction: 'expense', is_active: true,
        override_category_id: null as string | null, category_id: null as string | null, revision: 1, evidence_count: 2, has_conflict: true }];
    const mutations: Record<string, unknown>[] = [];
    await page.route('**/api/finance/category-memories', async route => {
        if (route.request().method() === 'PATCH') {
            const input = route.request().postDataJSON();
            mutations.push(input);
            rows = input.action === 'forget' ? [] : rows.map(row => ({ ...row,
                override_category_id: input.category_id, category_id: input.category_id,
                is_active: input.is_active ?? row.is_active, has_conflict: input.category_id === null,
            }));
        }
        await route.fulfill({ json: { data: rows } });
    });
    await page.goto('/finance/settings?section=rules');
    await page.getByRole('button', { name: 'Learned categories', exact: true }).click();
    await expect(page.getByText('Different categories were chosen.', { exact: false })).toBeVisible();
    await page.getByRole('combobox', { name: 'Category for Corner Cafe' }).click();
    await page.getByRole('option', { name: 'Always use Food' }).click();
    await expect(page.getByText('Different categories were chosen.', { exact: false })).toHaveCount(0);
    await page.getByRole('combobox', { name: 'Category for Corner Cafe' }).click();
    await page.getByRole('option', { name: 'Use learned choices', exact: true }).click();
    await expect(page.getByText('Different categories were chosen.', { exact: false })).toBeVisible();
    await page.getByRole('combobox', { name: 'Category for Corner Cafe' }).click();
    await page.getByRole('option', { name: 'Always use Food' }).click();
    const toggle = page.getByRole('switch', { name: 'Enable category learning for Corner Cafe' });
    await expect(toggle).toBeEnabled();
    await toggle.focus(); await page.keyboard.press('Space');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(mutations.at(-1)).toMatchObject({ id, category_id: category, is_active: false });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
    await page.screenshot({ path: info.outputPath('learned-categories.png'), fullPage: true });
    const forget = page.getByRole('button', { name: 'Forget', exact: true });
    await forget.click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(forget).toBeFocused();
    await forget.click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Forget', exact: true }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Refresh categories', exact: true })).toBeFocused();
    await expect(page.getByText('Merchant category corrections in Review and Transactions will appear here.')).toBeVisible();
});

test('sets and clears a saved payee mapping without teaching it from transactions', async ({ page }) => {
    await page.route('**/api/finance/reference-data', route => route.fulfill({ json: { data: {
        sources: [], categories: [{ id: category, name: 'Gifts' }],
    } } }));
    await page.route('**/api/finance/rules', route => route.fulfill({ json: { data: [], learning: { availability: 'never_run' } } }));
    await page.route('**/api/finance/category-memories', route => route.fulfill({ json: { data: [] } }));
    let expense: string | null = null;
    const changes: unknown[] = [];
    await page.route('**/api/finance/payee-categories', route => {
        if (route.request().method() === 'PATCH') {
            const body = route.request().postDataJSON();
            changes.push(body);
            expense = body.category_id;
        }
        return route.fulfill({ json: { data: [{ id, name: 'Alex', expense, income: null }] } });
    });
    await page.goto('/finance/settings?section=rules');
    const section = page.getByRole('button', { name: 'Payee mappings' });
    const open = async () => {
        await section.click();
        await page.getByRole('combobox', { name: 'Saved payee' }).click();
        await page.getByRole('option', { name: 'Alex' }).click();
    };
    await open();
    const expenses = page.getByRole('combobox', { name: 'Expense category' });
    await expenses.click();
    await page.getByRole('option', { name: 'Gifts', exact: true }).click();
    await expect(expenses).toContainText('Gifts');
    await section.click();
    await open();
    await expect(expenses).toContainText('Gifts');
    await expect(page.getByRole('combobox', { name: 'Income category' })).toContainText('No mapping');
    await expenses.click();
    await page.getByRole('option', { name: 'No mapping' }).click();
    await expect(expenses).toContainText('No mapping');
    expect(changes).toEqual([{ payee_id: id, direction: 'expense', category_id: category }, { payee_id: id, direction: 'expense', category_id: null }]);
    await expect(page.getByText(/expense notifications default to Food/)).toBeVisible();
    await expect(page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).resolves.toBe(true);
});
