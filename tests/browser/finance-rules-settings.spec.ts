import { expect, test } from '@playwright/test';

const sources = [
    { id: '52000000-0000-4000-8000-000000000001', name: 'Ryt Bank' },
    { id: '52000000-0000-4000-8000-000000000002', name: 'TnG' },
];

const longFormat = 'PaymentReference'.repeat(24);

test.beforeEach(async ({ page }) => {
    await page.route('**/api/finance/reference-data', route => route.fulfill({ json: { data: { sources, categories: [] } } }));
    await page.route('**/api/finance/category-memories', route => route.fulfill({ json: { data: [] } }));
    await page.route(url => url.pathname === '/api/finance/notification-patterns', route => {
        const source = new URL(route.request().url()).searchParams.get('source_id');
        return route.fulfill({ json: { data: Array.from({ length: 12 }, (_, index) => ({
            id: `${source}-${index}`,
            name: `Pattern ${index + 1}`,
            definition: { version: 1, parts: [longFormat, { kind: 'amount', field: 'amount' }] },
            origin: 'starter',
            is_active: true,
            evidence_valid: true,
            revision: 1,
        })) } });
    });
});

test('starts collapsed and supports keyboard navigation through one section at a time', async ({ page }) => {
    await page.route('**/api/finance/rules', route => route.fulfill({ json: { data: [], learning: { availability: 'never_run' } } }));
    await page.goto('/finance/settings?section=rules');
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['New rule', 'Notification patterns', 'Learned categories', 'Payee mappings', 'Learning']);
    const newRule = page.getByRole('button', { name: 'New rule', exact: true });
    const notifications = page.getByRole('button', { name: 'Notification patterns', exact: true });
    const learned = page.getByRole('button', { name: 'Learned categories', exact: true });
    const mappings = page.getByRole('button', { name: 'Payee mappings', exact: true });
    const learning = page.getByRole('button', { name: 'Learning', exact: true });
    for (const section of [newRule, notifications, learned, mappings, learning]) {
        await expect(section).toHaveAttribute('aria-expanded', 'false');
        const panelId = await section.getAttribute('aria-controls');
        await expect(page.locator(`[id="${panelId}"]`)).toBeHidden();
    }
    await expect(page.getByRole('textbox', { name: 'Rule name' })).toHaveCount(0);
    await page.keyboard.press('Tab');
    await expect(newRule).toBeFocused();
    await expect(newRule).toHaveCSS('outline-style', 'solid');
    await page.keyboard.press('Tab');
    await expect(notifications).toBeFocused();
    await page.keyboard.press('Space');
    await expect(notifications).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('region', { name: 'Notification patterns', exact: true })).toBeVisible();
    const source = page.getByRole('combobox', { name: 'Notification source' });
    await expect(source).toBeEnabled();
    await page.keyboard.press('Tab');
    await expect(source).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(notifications).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(notifications).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Tab');
    await expect(learned).toBeFocused();
});

test('keeps selections and the rule draft when switching sections, then saves the draft', async ({ page }) => {
    await page.route('**/api/finance/rules', async route => {
        if (route.request().method() === 'POST') {
            expect(route.request().postDataJSON()).toMatchObject({ name: 'Toll payments', pattern: 'PayDirect Toll' });
            return route.fulfill({ json: { data: { id: 'new-rule' } } });
        }
        return route.fulfill({ json: { data: [], learning: { availability: 'never_run' } } });
    });
    await page.goto('/finance/settings?section=rules');
    const newRule = page.getByRole('button', { name: 'New rule', exact: true });
    const notifications = page.getByRole('button', { name: 'Notification patterns', exact: true });
    const learned = page.getByRole('button', { name: 'Learned categories', exact: true });
    await newRule.click();
    const ruleName = page.getByRole('textbox', { name: /^Rule name/ });
    const matchText = page.getByRole('textbox', { name: /^Text to match/ });
    await ruleName.fill('Toll payments');
    await matchText.fill('PayDirect Toll');
    await notifications.click();
    await expect(newRule).toHaveAttribute('aria-expanded', 'false');
    const source = page.getByRole('combobox', { name: 'Notification source', exact: true });
    await source.click();
    await page.getByRole('option', { name: 'TnG', exact: true }).click();
    await expect(source).toContainText('TnG');
    await expect(page.getByRole('button', { name: 'Edit Pattern 12', exact: true })).toBeVisible();
    const format = page.getByText(`${longFormat}[amount]`, { exact: true }).filter({ visible: true }).first();
    await expect(format).toBeVisible();
    expect(await format.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await learned.click();
    await expect(notifications).toHaveAttribute('aria-expanded', 'false');
    await expect(learned).toBeFocused();
    await expect(learned).toBeInViewport({ ratio: 1 });
    await notifications.click();
    await expect(source).toContainText('TnG');
    await newRule.click();
    await expect(ruleName).toHaveValue('Toll payments');
    await expect(matchText).toHaveValue('PayDirect Toll');
    await matchText.press('Enter');
    await expect(page.getByText('Rule added', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(ruleName).toHaveValue('');
    await expect(learned).toHaveAttribute('aria-expanded', 'false');
});

test('creates, edits and pauses a configurable screenshot rule', async ({ page }) => {
    const card = { id: '52000000-0000-4000-8000-000000000003', name: 'TnG Card' };
    const transport = { id: '52000000-0000-4000-8000-000000000004', name: 'Transport' };
    const toll = { id: 'toll', source: 'manual', name: 'Toll Payment' };
    let rail: Record<string, unknown> | undefined;
    await page.route('**/api/finance/reference-data', route => route.fulfill({
        json: { data: { sources: [...sources, card], categories: [transport] } },
    }));
    await page.route('**/api/finance/rules', route => {
        const request = route.request();
        if (request.method() === 'POST') {
            const input = request.postDataJSON();
            expect(input).toMatchObject({
                match_type: 'screenshot_text', pattern: 'Transaction Type Usage', screenshot_markers: ['40_KVMRT', 'KJ LINE'],
                merchant_name: 'Rapid KL', source_id: card.id, category_id: transport.id, direction: 'expense',
            });
            rail = { ...input, id: 'rail', source: 'screenshot', is_active: true, created_at: '2026-12-03' };
            return route.fulfill({ json: { data: rail } });
        }
        if (request.method() === 'PUT') {
            const input = request.postDataJSON();
            expect(input.id).toBe('rail');
            rail = { ...rail, ...input };
            return route.fulfill({ json: { data: rail } });
        }
        return route.fulfill({ json: { data: rail ? [toll, rail] : [toll], learning: { availability: 'never_run' } } });
    });
    await page.goto('/finance/settings?section=rules');
    await page.getByRole('button', { name: 'New rule', exact: true }).click();
    await page.getByRole('textbox', { name: /^Rule name/ }).fill('Rail fares');
    await page.getByRole('combobox', { name: 'Match type' }).click();
    await page.getByRole('option', { name: 'Screenshot text', exact: true }).click();
    await page.getByRole('textbox', { name: /^Required screenshot text/ }).fill('Transaction Type Usage');
    const markers = page.getByRole('textbox', { name: 'Additional markers' });
    await markers.fill('40_KVMRT');
    await markers.press('Enter');
    await page.keyboard.insertText('KJ LINE');
    await expect(markers).toHaveValue('40_KVMRT\nKJ LINE');
    await page.getByRole('textbox', { name: 'Set merchant' }).fill('Rapid KL');
    for (const [field, option] of [['Set source', 'TnG Card'], ['Set category', 'Transport'], ['Set direction', 'Expense']]) {
        await page.getByRole('combobox', { name: field, exact: true }).click();
        await page.getByRole('option', { name: option, exact: true }).click();
    }
    await page.getByRole('button', { name: 'Add rule', exact: true }).click();
    await expect(page.getByText('Rule added', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Edit Rail fares' }).click();
    await expect(page.getByRole('textbox', { name: 'Set merchant' })).toHaveValue('Rapid KL');
    await page.getByRole('textbox', { name: 'Additional markers' }).fill('40_KVMRT\nKJ LINE\nPARAMOUNT LRT');
    await page.getByRole('button', { name: 'Save rule', exact: true }).click();
    await expect(page.getByText('Rule saved', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    const status = page.getByRole('switch', { name: 'Enable Rail fares' });
    await status.click();
    await expect(status).toHaveAttribute('aria-checked', 'false');
    await page.reload();
    await page.getByRole('button', { name: 'New rule', exact: true }).click();
    await expect(status).toHaveAttribute('aria-checked', 'false');
    await page.getByRole('button', { name: 'Edit Rail fares' }).click();
    await expect(page.getByRole('textbox', { name: 'Additional markers' })).toHaveValue('40_KVMRT\nKJ LINE\nPARAMOUNT LRT');
});
