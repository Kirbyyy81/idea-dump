import { expect, test } from '@playwright/test';
import type { FinanceShareBatch } from '../../lib/types';

const batch: FinanceShareBatch = {
    id: 'batch', status: 'PROCESSING', total_files: 4, queued_files: 3, processing_files: 1,
    completed_files: 0, review_files: 0, duplicate_files: 0, failed_files: 0,
    items: Array.from({ length: 4 }, (_, index) => ({ id: String(index),
        original_filename: `Screenshot_20260921_1508${index}_very_long_receipt_filename.png`,
        status: index === 0 ? 'PROCESSING' : 'QUEUED' })),
};

test.beforeEach(async ({ page }) => {
    await page.route('**/api/finance/reference-data', (route) => route.fulfill({ json: { data: { sources: [], categories: [] } } }));
});

for (const status of ['QUEUED', 'PROCESSING', 'CLEANING_UP'] as const) {
    test(`batch ${status} keeps entry available and progress compact`, async ({ page }, testInfo) => {
        await page.route('**/api/finance/share-batches/active', (route) => route.fulfill({ json: { data: { ...batch, status } } }));
        await page.goto('/finance/add');
        await expect(page.getByRole('heading', { name: /Batch 1/ })).toBeVisible();
        await expect(page.getByRole('group', { name: 'Transaction entry method' })).toBeVisible();
        await expect(page.getByText('Transaction screenshot', { exact: true })).toBeVisible();
        await expect(page.getByText('Ready - you may close the app')).toHaveCount(0);
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
        await expect(page.getByText('0 of 4 finished')).toBeVisible();
        await expect(page.getByText('Added', { exact: true })).toHaveCount(0);
        await page.getByText('Images (4)').click();
        await expect(page.getByRole('listitem')).toHaveCount(4);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
        await page.screenshot({ path: testInfo.outputPath(`batch-${status.toLowerCase()}.png`), fullPage: true });
    });
}

test('polling failure preserves the batch and successful empty status clears progress', async ({ page }) => {
    await page.clock.install();
    let outcome: 'active' | 'error' | 'empty' = 'active';
    await page.route('**/api/finance/share-batches/active', (route) => outcome === 'error'
        ? route.fulfill({ status: 503, json: { error: 'Unavailable' } })
        : route.fulfill({ json: { data: outcome === 'active' ? batch : null } }));
    await page.goto('/finance/add');
    await expect(page.getByRole('heading', { name: /Processing images/ })).toBeVisible();
    outcome = 'error';
    await page.clock.runFor(3_100);
    await expect(page.getByRole('alert')).toContainText('Unable to refresh processing status.');
    await expect(page.getByRole('group', { name: 'Transaction entry method' })).toBeVisible();
    outcome = 'empty';
    await page.getByRole('button', { name: 'Retry', exact: true }).click();
    await expect(page.getByRole('group', { name: 'Transaction entry method' })).toBeVisible();
    await expect(page.getByText('Transaction screenshot', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Processing images/ })).toHaveCount(0);
    await expect(page.getByText('Batch complete')).toHaveCount(0);
});

test('Screenshot picker reviews multiple images and returns after removal', async ({ page }, testInfo) => {
    await page.route('**/api/finance/share-batches/active', (route) => route.fulfill({ json: { data: null } }));
    await page.goto('/finance/add');
    const picker = page.locator('input[type=file]');
    await expect(picker).toHaveAttribute('multiple', '');
    const base64 = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 100; canvas.height = 200;
        canvas.getContext('2d')!.fillRect(0, 0, 100, 200);
        return canvas.toDataURL('image/png').split(',')[1];
    });
    const buffer = Buffer.from(base64, 'base64');
    await picker.setInputFiles([
        { name: 'first.png', mimeType: 'image/png', buffer },
        { name: 'second.png', mimeType: 'image/png', buffer },
    ]);
    await expect(page.getByRole('heading', { name: 'Review selected images' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Process 2 images' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Process screenshot' })).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath('screenshot-batch-mobile.png'), fullPage: true });
    await page.getByRole('button', { name: 'Remove second.png' }).click();
    await expect(page.getByRole('button', { name: 'Process 1 image' })).toBeEnabled();
    await page.getByRole('button', { name: 'Remove first.png' }).click();
    await expect(page.getByRole('button', { name: 'Process screenshot' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
});

for (const initiallyBusy of [true, false]) {
    test(`single screenshot queues once when ${initiallyBusy ? 'busy' : 'another device starts a batch'}`, async ({ page }, testInfo) => {
        const batches = initiallyBusy ? [batch] : [];
        let direct = 0;
        let uploads = 0;
        let commits = 0;
        await page.route('**/api/finance/share-batches/active', route => route.fulfill({ json: { data: batches[0] ?? null, batches } }));
        await page.route('**/test-ocr', route => {
            direct++;
            if (!initiallyBusy) batches.push(batch);
            return route.fulfill({ status: 409 });
        });
        await page.route('**/api/finance/share-batches/prepare', route => {
            const file = route.request().postDataJSON().files[0];
            return route.fulfill({ json: { data: {
                uploads: [{ client_id: file.client_id, path: 'image.png', token: 'signed' }],
                reservation_id: 'reservation', batch_id: 'extra',
            } } });
        });
        await page.route('**/storage/v1/object/upload/sign/**', route => {
            uploads++;
            return route.fulfill({ json: { Key: 'image.png' } });
        });
        await page.route('**/api/finance/share-batches/commit', route => {
            commits++;
            if (commits === 1) {
                batches.push({ ...batch, id: 'extra', total_files: 1, status: 'WAITING', processing_files: 0, queued_files: 1, items: [] });
                return route.fulfill({ status: 503, json: { error: 'Response interrupted' } });
            }
            return route.fulfill({ json: { data: { batch_id: 'extra', safe_to_close: true } } });
        });
        await page.goto('/finance/add');
        const png = await page.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1]);
        await page.locator('input[type=file]').setInputFiles({ name: 'extra.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
        const process = page.getByRole('button', { name: 'Process 1 image' });
        if (initiallyBusy) await process.click();
        else await page.getByRole('button', { name: 'Process screenshot' }).click();
        await expect(page.getByText('Response interrupted')).toBeVisible();
        await process.click();
        await expect(page.getByRole('heading', { name: 'Batch 2 · Waiting' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Process screenshot' })).toBeVisible();
        expect([direct, uploads, commits]).toEqual([initiallyBusy ? 0 : 1, 1, 2]);
        batches[0] = { ...batch, status: 'COMPLETED', items: [], completed_files: 3, review_files: 1, processing_files: 0, queued_files: 0 };
        batches[1].status = 'PROCESSING';
        batches[1].processing_files = 1;
        batches[1].queued_files = 0;
        await page.reload();
        await expect(page.getByRole('heading', { name: 'Batch 1 · Completed' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Batch 2 · Processing images' })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
        await page.screenshot({ path: testInfo.outputPath('fifo.png'), fullPage: true });
        batches.length = 0;
        await expect(page.getByRole('progressbar')).toHaveCount(0, { timeout: 8_000 });
    });
}
