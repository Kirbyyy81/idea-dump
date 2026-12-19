import { expect, test } from '@playwright/test';

test('large uncropped preview and one popup through reading, error, retry and review', async ({ page }, testInfo) => {
    await page.route('**/api/finance/reference-data', (route) => route.fulfill({ json: { data: { sources: [], categories: [] } } }));
    await page.route('**/api/finance/share-batches/active', (route) => route.fulfill({ json: { data: null } }));
    let finish!: () => void;
    let attempt = 0;
    let requests = 0;
    await page.route('**/test-ocr', async (route) => {
        requests++;
        await new Promise<void>((resolve) => { finish = resolve; });
        attempt++;
        await route.fulfill(attempt === 1 ? { status: 503 } : { json: {
            data: { candidate: { id: 'candidate-1' }, auto_confirmed: false, transaction: null },
        } });
    });
    await page.goto('/finance/add');
    await expect(page.getByRole('button', { name: 'Process screenshot' })).toBeVisible();
    const png = await page.evaluate(() => {
        const canvas = document.createElement('canvas'); canvas.width = 400; canvas.height = 800;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 400, 800);
        ctx.fillStyle = '#191917'; ctx.font = '24px sans-serif';
        ctx.fillText('Receipt top', 20, 40); ctx.fillText('Receipt bottom', 20, 770);
        return canvas.toDataURL('image/png').split(',')[1];
    });
    await page.locator('input[type=file]').setInputFiles({ name: 'receipt.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    const preview = page.getByRole('img', { name: 'Transaction screenshot preview' });
    await expect(preview).toHaveCSS('object-fit', 'contain');
    const box = await preview.boundingBox();
    expect(box!.height).toBeGreaterThan(250);
    expect(box!.width).toBeGreaterThan(280);
    await page.screenshot({ path: testInfo.outputPath('large-preview.png'), fullPage: true });
    await page.getByRole('button', { name: 'Process screenshot' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Reading screenshot', { exact: true })).toBeVisible();
    await expect(dialog).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await expect(page.getByText('You may leave the app.')).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath('processing.png'), fullPage: true });
    finish();
    await expect(dialog.getByRole('alert')).toContainText('Connection interrupted');
    await dialog.getByRole('button', { name: 'Retry' }).click();
    await expect(dialog.getByText('Reading screenshot', { exact: true })).toBeVisible();
    await expect.poll(() => attempt).toBe(1);
    await expect.poll(() => requests).toBe(2);
    finish();
    await expect(dialog.getByText('You may leave the app.')).toBeVisible();
    await expect(page).toHaveURL(/\/finance\/add$/);
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await page.screenshot({ path: testInfo.outputPath('ready-for-review.png'), fullPage: true });
    await dialog.getByRole('button', { name: 'Continue' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/finance\/review\?candidate=candidate-1$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
});

test('review drops source-specific suggestions when switching wallets and keeps manual edits', async ({ page }) => {
    const sources = [{ id: 'wallet', name: 'Wallet' }, { id: 'bank', name: 'Bank' }];
    await page.route('**/api/finance/reference-data', route => route.fulfill({ json: { data: { sources, categories: [] } } }));
    await page.addInitScript(() => {
        (window as unknown as { reviewInitial: unknown }).reviewInitial = [{
            id: 'candidate-1', duplicate_outcome: 'none', duplicate_signals: [],
            payload: {
                source_id: 'wallet', merchant: 'Sample Voucher', direction: 'income', amount: 5, currency: 'MYR',
                transaction_date: '2026-09-10', matched_rule_names: [], screenshot_suggestions: ['merchant', 'direction'],
                parser_template_baseline: { merchant: 'Details', direction: null },
            },
        }];
    });
    await page.goto('/finance/review');
    const hint = page.getByText(/merchant and direction suggested/);
    await expect(hint).toBeVisible();
    const merchant = page.locator('#review-merchant');
    await expect(merchant).toHaveValue('Sample Voucher');
    await merchant.fill('My own entry');
    await page.getByRole('combobox', { name: 'Transaction source' }).click();
    await page.getByRole('option', { name: 'Bank', exact: true }).click();
    await expect(hint).toHaveCount(0);
    await expect(merchant).toHaveValue('My own entry');
    await expect(page.getByText('No direction was detected.', { exact: false })).toBeVisible();
});
