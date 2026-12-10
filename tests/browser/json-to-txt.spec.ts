import { expect, test } from '@playwright/test';

const route = '/log-viewer/json-to-txt';
const name = 'yes_shop_scan_type_config.json';
const source = '{\n  "shop": "Yes Shop", "id": 9007199254740993, "mode": 1e+02\n}';
const expected = '{"shop":"Yes Shop","id":9007199254740993,"mode":1e+02}';

for (const method of ['picker', 'drop', 'paste file', 'paste text'] as const) {
    test(method + ' preserves the config in the preview, clipboard and download', async ({ page, context }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await page.goto(route);
        const input = page.getByRole('textbox', { name: 'JSON input' });
        if (method === 'picker') {
            const chooser = page.waitForEvent('filechooser');
            await page.getByRole('button', { name: 'Choose JSON file' }).click();
            await (await chooser).setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(source) });
        } else if (method === 'paste text') {
            await page.evaluate(text => navigator.clipboard.writeText(text), source);
            await input.focus();
            await page.keyboard.press('ControlOrMeta+v');
        } else {
            await input.evaluate((el, { method, source, name }) => {
                const data = new DataTransfer();
                data.items.add(new File([source], name, { type: 'application/json' }));
                const init = { bubbles: true, cancelable: true };
                el.dispatchEvent(method === 'drop' ? new DragEvent('drop', { ...init, dataTransfer: data })
                    : new ClipboardEvent('paste', { ...init, clipboardData: data }));
            }, { method, source, name });
        }
        const preview = page.getByRole('textbox', { name: 'Single-line preview' });
        await expect(preview).toHaveValue(expected);
        const copy = page.getByRole('button', { name: 'Copy', exact: true });
        await copy.click();
        await expect(page.getByRole('status')).toHaveText('Copied.');
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expected);
        const downloadButton = page.getByRole('button', { name: 'Download .txt' });
        const pending = page.waitForEvent('download');
        await downloadButton.click();
        const download = await pending;
        expect(download.suggestedFilename()).toBe(method === 'paste text' ? 'config.txt' : 'yes_shop_scan_type_config.txt');
        const pieces: Buffer[] = [];
        for await (const chunk of await download.createReadStream()) pieces.push(chunk);
        expect(Buffer.concat(pieces)).toEqual(Buffer.from(expected));

        await input.fill('{');
        await expect(page.getByText(/invalid json/i)).toBeVisible();
        await expect(preview).toHaveValue('');
        await expect(copy).toBeDisabled();
        await expect(downloadButton).toBeDisabled();
        await input.fill('');
        await expect(page.getByText(/invalid json/i)).toHaveCount(0);
        await expect(copy).toBeDisabled();
    });
}

test('denied access hides the converter and sidebar entry', async ({ page }) => {
    await page.goto(route + '?denied');
    await expect(page.getByRole('textbox', { name: 'JSON input' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'JSON to TXT' })).toHaveCount(0);
});

test('new text supersedes a pending file and a rejected file clears the result', async ({ page }) => {
    await page.goto(route);
    const input = page.getByRole('textbox', { name: 'JSON input' });
    const preview = page.getByRole('textbox', { name: 'Single-line preview' });
    const release = await input.evaluateHandle(el => {
        const data = new DataTransfer();
        const file = new File(['{}'], 'old.json');
        let finish!: (value: string) => void;
        file.text = () => new Promise<string>(resolve => { finish = resolve; });
        data.items.add(file);
        el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
        return () => finish('{}');
    });
    await expect(page.getByRole('status')).toHaveText('Reading file…');
    await input.fill('[ 2 ]');
    await release.evaluate(finish => finish());
    await expect(preview).toHaveValue('[2]');
    await page.getByLabel('JSON file', { exact: true }).setInputFiles({
        name: 'old.txt', mimeType: 'text/plain', buffer: Buffer.from('{}'),
    });
    await expect(page.getByText('Choose one .json file.')).toBeVisible();
    await expect(preview).toHaveValue('');
    await expect(page.getByRole('button', { name: 'Download .txt' })).toBeDisabled();
});
