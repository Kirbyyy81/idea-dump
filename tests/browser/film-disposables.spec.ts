import { expect, test } from '@playwright/test';

test('registers a disposable, filters the mixed shelf and advances manually after an empty sync', async ({ page }, testInfo) => {
    const roll = {
        id: 'new', brand: 'Kodak', film_name: 'FunSaver', status: 'UNUSED', frames_taken: 0,
        product_type: 'DISPOSABLE', format: '35mm', film_type: 'NEGATIVE', iso: 800, exposures: 27,
    };
    const updates: Record<string, unknown>[] = [];
    await page.route('**/film-cameras/*', route => route.fulfill({ path: 'public' + new URL(route.request().url()).pathname }));
    await page.route('**/film-labels/*', route => route.fulfill({ path: 'public' + new URL(route.request().url()).pathname }));
    await page.route('**/api/film/**', route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        if (path.endsWith('/cameras')) return route.fulfill({ json: { data: [] } });
        if (path.endsWith('/sync')) return route.fulfill({ json: { data: { synced_count: 0, removed_count: 0 } } });
        if (path.endsWith('/rolls') && request.method() === 'GET') {
            return route.fulfill({ json: { data: [
                roll,
                { ...roll, id: 'regular', product_type: 'ROLL', film_name: 'Gold 200' },
                { ...roll, id: 'fuji', exposures: 27, frames_taken: 6, status: 'SHOOTING', brand: 'Fujifilm', film_name: 'QuickSnap Flash 400' },
                { ...roll, id: 'ultramax', product_type: 'ROLL', film_name: 'UltraMax 400' },
                { ...roll, id: 'ace', exposures: 27, frames_taken: 0, status: 'UNUSED', brand: 'Fujifilm', film_name: 'Simple Ace' },
            ] } });
        }
        if (request.method() === 'POST' || request.method() === 'PUT') {
            const input = request.postDataJSON();
            updates.push(input);
            Object.assign(roll, input);
        }
        return route.fulfill({ json: { data: roll } });
    });

    await page.goto('/film/new-roll');
    await page.getByRole('combobox', { name: 'Product type' }).click();
    await page.getByRole('option', { name: 'Disposable camera' }).click();
    await page.getByRole('combobox', { name: 'Film brand' }).click();
    await page.getByRole('option', { name: 'Kodak' }).click();
    await page.getByRole('combobox', { name: 'Camera model' }).click();
    await page.getByRole('option', { name: 'FunSaver' }).click();
    await expect(page.getByRole('spinbutton', { name: 'Exposures' })).toHaveValue('27');
    await expect(page.getByText('Assign later')).toHaveCount(0);
    await page.getByRole('spinbutton', { name: 'Exposures' }).fill('39');
    await page.getByRole('button', { name: 'Place on Shelf' }).click();
    await expect(page.getByRole('heading', { name: 'FunSaver' })).toBeVisible();
    expect(updates[0]).toMatchObject({ product_type: 'DISPOSABLE', iso: 800, exposures: 39, camera_id: null, has_flash: true });
    expect(updates[0]).not.toHaveProperty('status');
    await page.getByRole('spinbutton', { name: 'Frames taken' }).fill('39');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect.poll(() => updates.length).toBe(2);
    expect(updates[1]).not.toHaveProperty('status');
    await expect(page.getByText('Unused', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Start shooting' }).click();
    await expect(page.getByText('Shooting', { exact: true })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('Stage updated to Shooting.');
    await page.getByRole('button', { name: 'Dismiss notification' }).click();
    await expect(page.getByRole('status')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Finish shooting' })).toBeEnabled();
    expect(updates[2]).toEqual({ id: 'new', status: 'SHOOTING' });
    await page.goto('/film');
    const library = page.getByRole('region', { name: 'Roll Library' });
    const cameras = library.getByRole('link', { name: /disposable camera$/ });
    const rolls = library.getByRole('link', { name: /^Open .* roll$/ });
    await expect(rolls).toHaveCount(2);
    await expect(cameras).toHaveCount(3);
    await expect(cameras).toHaveText(['', '', '']);
    await expect.poll(() => cameras.locator('img').evaluateAll(images =>
        images.every(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
    await expect(page.getByRole('link', { name: 'Open Gold 200 roll' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
    const lastRoll = await rolls.last().boundingBox();
    const firstCamera = await cameras.first().boundingBox();
    expect(firstCamera!.y).toBeGreaterThan(lastRoll!.y + lastRoll!.height);
    expect(firstCamera!.x).toBeCloseTo((await rolls.first().boundingBox())!.x, 0);
    await expect(library.getByRole('link', { name: 'Add roll' })).toHaveCount(1);
    await library.screenshot({ path: testInfo.outputPath('mixed-shelf.png'), scale: 'css' });
    await page.getByRole('combobox', { name: 'Product type' }).click();
    await page.getByRole('option', { name: 'Film rolls' }).click();
    await expect(cameras).toHaveCount(0);
    await expect(rolls).toHaveCount(2);
    await page.getByRole('combobox', { name: 'Product type' }).click();
    await page.getByRole('option', { name: 'Disposable cameras' }).click();
    await expect(rolls).toHaveCount(0);
    await expect(cameras).toHaveCount(3);
    await expect(library.locator('[data-film-row]').first().getByRole('link').first()).toHaveAccessibleName('Open Kodak FunSaver disposable camera');
    await cameras.first().click();
    await expect(page.getByRole('spinbutton', { name: 'Exposures' })).toHaveValue('39');
    await page.getByRole('link', { name: /Processing/ }).click();
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect.poll(() => updates.length).toBe(4);
    expect(updates[3]).not.toHaveProperty('status');
    await page.getByRole('link', { name: /Drive/ }).click();
    const sync = page.waitForResponse(response => response.url().endsWith('/sync'));
    await page.getByRole('button', { name: 'Sync photos' }).click();
    await sync;
    await expect(page.getByRole('heading', { name: 'Google Drive' })).toBeVisible();
    await expect(page.getByText('Shooting', { exact: true })).toBeVisible();
    for (const [label, status] of [
        ['Finish shooting', 'FINISHED'],
        ['Send to lab', 'PROCESSING'], ['Mark as processed', 'PROCESSED'],
    ]) {
        await page.getByRole('button', { name: label, exact: true }).click();
        await expect.poll(() => updates.at(-1)).toEqual({ id: roll.id, status });
    }
    await expect(page.getByText('Processed', { exact: true })).toBeVisible();
    expect(updates).toHaveLength(7);
});

test('refreshes the stage after saving a lab and syncing photos without leaving the selected tab', async ({ page }) => {
    const roll = {
        id: 'camera', product_type: 'DISPOSABLE', brand: 'Kodak', film_name: 'FunSaver',
        status: 'SHOOTING', frames_taken: 0, exposures: 27, iso: 800, format: '35mm',
        drive_folder_id: 'folder',
    };
    await page.route('**/api/film/**', route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/cameras')) return route.fulfill({ json: { data: [] } });
        if (route.request().method() === 'PUT') {
            const input = route.request().postDataJSON();
            expect(input.lab_name).toBe('Local Lab');
            expect(input).not.toHaveProperty('status');
            Object.assign(roll, input, { status: 'PROCESSING' });
        }
        if (path.endsWith('/sync')) {
            roll.status = 'PROCESSED';
            roll.frames_taken = 27;
            return route.fulfill({ json: { data: { synced_count: 27, removed_count: 0 } } });
        }
        return route.fulfill({ json: { data: roll } });
    });

    await page.goto('/film/rolls/camera?step=processing');
    await page.getByRole('textbox', { name: 'Lab name' }).fill('Local Lab');
    await expect(page.getByText('Shooting', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('button', { name: 'Mark as processed' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Processing' })).toBeVisible();
    await page.getByRole('link', { name: /Drive/ }).click();
    await page.getByRole('button', { name: 'Sync photos' }).click();
    await expect(page.getByText('Processed', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Google Drive' })).toBeVisible();
});
