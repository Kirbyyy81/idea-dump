import { expect, test } from '@playwright/test';
import { archivedTag, tripTag, tagTransactions } from './finance-tags-fixture';
test.beforeEach(async ({page})=> {
    await page.route('**/api/finance/reference-data', route=>route.fulfill({json:{data:{sources:[{id:tagTransactions[0].source_id,name:'Bank'}],categories:[],tags:[tripTag,archivedTag]}}}));
});
test('selects existing tags without a search field and saves them in the editor', async ({ page }, info) => {
    const extra = { id: '10000000-0000-4000-8000-000000000003', name: 'Travel - Taiwan 2026', is_archived: false };
    await page.route('**/api/finance/reference-data', route => route.fulfill({ json: { data: { sources: [{ id: tagTransactions[0].source_id, name: 'Bank' }], categories: [], tags: [tripTag, archivedTag, extra] } } }));
    let body: Record<string, unknown> | undefined;
    await page.route('**/api/finance/transactions', async route => { body = route.request().postDataJSON(); await route.fulfill({ json: { data: tagTransactions[0] } }); });
    await page.goto('/finance/transactions/edit?id=' + tagTransactions[0].id);
    await page.getByRole('button', { name: 'Choose tags', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Holiday', exact: true })).toBeFocused();
    await expect(page.getByRole('textbox', { name: 'Search tags' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Create/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Hackathon (archived)', exact: true })).toHaveCount(0);
    await page.keyboard.press('t');
    const travel = page.getByRole('button', { name: extra.name, exact: true });
    await expect(travel).toBeFocused();
    await expect(travel).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Selected tags')).toContainText(extra.name);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Choose tags', exact: true })).toBeFocused();
    await page.screenshot({ path: info.outputPath('tagged-editor.png'), fullPage: true });
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect.poll(() => body?.tag_ids).toEqual([tripTag.id, extra.id]);
});
test('dashboard omits tag controls and drops legacy tags from navigation and transaction links', async ({ page }) => {
    await page.goto('/finance?month=2026-09&date=2026-09-17&tag_ids=' + archivedTag.id + '&tag_mode=exclude');
    await expect(page.getByRole('button', { name: 'Choose filter tags', exact: true })).toHaveCount(0);
    await expect(page.getByRole('combobox', { name: 'Tag matching', exact: true })).toHaveCount(0);
    const categories = page.getByRole('list', { name: 'Spending categories' });
    const href = new URL((await categories.getByRole('link').first().getAttribute('href'))!, page.url());
    expect(href.searchParams.has('tag_ids')).toBe(false);
    expect(href.searchParams.has('tag_mode')).toBe(false);
    await expect(page.getByRole('link', { name: 'View all', exact: true })).toHaveAttribute('href', '/finance/transactions?date=2026-09-17');
    await page.getByRole('button', { name: 'Previous month' }).click();
    await expect(page).toHaveURL(url => url.searchParams.get('month') === '2026-08' && !url.searchParams.has('tag_ids') && !url.searchParams.has('tag_mode'));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});
test('ledger keeps individual actions and tags without bulk selection', async ({ page }) => {
    await page.goto('/finance/transactions');
    await expect(page.getByRole('link', { name: 'Add transaction' })).toHaveAttribute('href', '/finance/add');
    await expect(page.getByRole('button', { name: 'More transaction actions' })).toHaveCount(0);
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await expect(page.getByRole('group', { name: 'Transaction metadata' }).filter({ hasText: 'Holiday' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Actions for Trip cafe' })).toBeVisible();
});

test('archives and restores tags without deleting historical assignments',async({page})=>{
    const calls:unknown[]=[];
    await page.route('**/api/finance/tags',async route=>{const body=route.request().postDataJSON();calls.push(body);await route.fulfill({json:{data:{...tripTag,...body}}});});
    await page.goto('/finance/settings?section=tags');
    await page.getByRole('button',{name:'Archive tag Holiday'}).click();
    await expect(page.getByRole('button',{name:'Restore tag Holiday'})).toBeVisible();
    await page.getByRole('button',{name:'Restore tag Holiday'}).click();
    await expect(page.getByRole('button',{name:'Archive tag Holiday'})).toBeVisible();
    expect(calls).toEqual([{id:tripTag.id,is_archived:true},{id:tripTag.id,is_archived:false}]);
});

test('ledger keeps six filters on one desktop row and collapses them on phones', async ({ page }, info) => {
    const mobile = info.project.name === 'mobile';
    if (!mobile) await page.setViewportSize({ width: 1152, height: 760 });
    await page.goto('/finance/transactions');
    const tags = page.getByRole('button', { name: 'Choose filter tags' });
    if (mobile) {
        await expect(tags).toBeHidden();
        await page.getByRole('button', { name: /^Filters/ }).click();
    }
    await expect(tags).toBeEnabled();
    await expect(page.getByText('Tag matching', { exact: true })).toHaveCount(0);
    await expect(page.getByText('From', { exact: true })).toHaveCount(0);
    if (!mobile) {
        const fields = [
            page.getByPlaceholder('Search transactions'),
            ...['Ledger period', 'Ledger source', 'Ledger category', 'Ledger transaction type'].map(name => page.getByRole('combobox', { name })),
            tags,
        ];
        const boxes = await Promise.all(fields.map(field => field.boundingBox()));
        for (const [index, box] of boxes.entries()) {
            expect(box!.y).toBeCloseTo(boxes[0]!.y, 0);
            if (index) expect(box!.x).toBeGreaterThan(boxes[index - 1]!.x);
        }
    }
    await page.screenshot({ path: info.outputPath('ledger-filters.png') });
    await tags.click();
    await expect(page.getByRole('group', { name: 'Filter tags', exact: true })).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: info.outputPath('ledger-picker.png') });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});

for (const flow of [
    { name: 'manual entry', path: '/finance/add', label: 'Tags', baseline: 'Transaction category', baselineLabel: 'Category' },
    { name: 'editing', path: '/finance/transactions/edit?id=' + tagTransactions[0].id, label: 'Tags', baseline: 'Transaction category', baselineLabel: 'Category' },
    { name: 'ledger filtering', path: '/finance/transactions', label: 'Filter tags', baseline: 'Ledger category', baselineLabel: 'Category' },
]) {
    test(`tag selector matches shared fields in ${flow.name}`, async ({ page }, info) => {
        await page.goto(flow.path);
        if (flow.name === 'manual entry') await page.getByRole('button', { name: 'Manual', exact: true }).click();
        if (flow.path === '/finance/transactions' && info.project.name === 'mobile') {
            await page.getByRole('button', { name: /^Filters/ }).click();
        }
        const tags = page.getByRole('button', { name: `Choose ${flow.label.toLowerCase()}`, exact: true });
        const baseline = page.getByRole('combobox', { name: flow.baseline, exact: true });
        await expect(tags).toBeEnabled();
        await expect(tags).toBeVisible();
        await expect(baseline).toBeVisible();
        const properties = ['height', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'paddingLeft', 'paddingRight', 'borderRadius', 'borderColor', 'backgroundColor'] as const;
        const tagStyles = await tags.evaluate((element, properties) => properties.map(property => getComputedStyle(element)[property]), properties);
        const fieldStyles = await baseline.evaluate((element, properties) => properties.map(property => getComputedStyle(element)[property]), properties);
        expect(tagStyles).toEqual(fieldStyles);
        const label = page.getByText(flow.label, { exact: true });
        const baselineLabel = page.getByText(flow.baselineLabel, { exact: true });
        for (const property of ['font-size', 'font-weight', 'color']) {
            await expect(label).toHaveCSS(property, await baselineLabel.evaluate((element, property) => getComputedStyle(element).getPropertyValue(property), property));
        }
        expect(await tags.locator('svg').count()).toBe(1);
        await baseline.press('ArrowDown');
        const referenceMenu = page.getByRole('listbox');
        const referenceOption = referenceMenu.getByRole('option').first();
        await expect(referenceOption).toBeFocused();
        const menuProperties = ['paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'borderRadius', 'borderWidth', 'borderColor', 'backgroundColor', 'boxShadow', 'fontSize'] as const;
        const optionProperties = ['height', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'borderRadius', 'borderWidth', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'outlineWidth', 'outlineOffset', 'outlineColor'] as const;
        const categoryMenuStyles = await referenceMenu.evaluate((element, properties) => properties.map(property => getComputedStyle(element)[property]), menuProperties);
        const categoryOptionStyles = await referenceOption.evaluate((element, properties) => properties.map(property => getComputedStyle(element)[property]), optionProperties);
        await page.keyboard.press('Escape');
        await tags.press('ArrowDown');
        const tagMenu = page.getByRole('group', { name: flow.label, exact: true });
        const focusedTag = tagMenu.locator('button[data-tag-name]:focus');
        await expect(focusedTag).toHaveCount(1);
        expect(await tagMenu.evaluate((element, properties) => properties.map(property => getComputedStyle(element)[property]), menuProperties)).toEqual(categoryMenuStyles);
        expect(await focusedTag.evaluate((element, properties) => properties.map(property => getComputedStyle(element)[property]), optionProperties)).toEqual(categoryOptionStyles);
        await expect(page.getByRole('textbox', { name: 'Search tags', exact: true })).toHaveCount(0);
        const holiday = page.getByRole('button', { name: 'Holiday', exact: true });
        const wasSelected = await holiday.getAttribute('aria-pressed') === 'true';
        await holiday.click();
        await expect(holiday).toHaveAttribute('aria-pressed', String(!wasSelected));
        if (wasSelected) await holiday.click();
        await expect(tags).toContainText(flow.name === 'ledger filtering' ? 'Include · 1' : 'selected');
        await page.keyboard.press('Escape');
        await expect(tags).toBeFocused();
        if (flow.name === 'editing') await page.screenshot({ path: info.outputPath('consistent-tag-selector.png'), fullPage: true });
        await page.evaluate(() => { document.documentElement.style.zoom = '2'; });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    });
}

test('ledger keeps multiple and archived tags while changing mode and reloading', async ({ page }, info) => {
    await page.goto('/finance/transactions?date=2026-09-17');
    const openFilters = async () => {
        if (info.project.name === 'mobile') await page.getByRole('button', { name: /^Filters/ }).click();
    };
    await openFilters();
    const choose = page.getByRole('button', { name: 'Choose filter tags' });
    const popup = page.getByRole('group', { name: 'Filter tags', exact: true });
    const holiday = popup.getByRole('button', { name: 'Holiday' });
    const archived = popup.getByRole('button', { name: 'Hackathon (archived)' });
    const exclude = popup.getByRole('button', { name: 'Exclude' });
    await choose.click();
    await expect(popup.getByRole('button', { name: 'Include' })).toHaveAttribute('aria-pressed', 'true');
    await holiday.click();
    await expect(choose).toHaveText('Include · 1');
    await archived.click();
    const ids = [tripTag.id, archivedTag.id].sort().join(',');
    await expect(page).toHaveURL(url => url.searchParams.get('tag_ids') === ids && url.searchParams.get('tag_mode') === 'include');
    await exclude.click();
    await expect(holiday).toHaveAttribute('aria-pressed', 'true');
    await expect(archived).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(url => url.searchParams.get('tag_ids') === ids && url.searchParams.get('tag_mode') === 'exclude' && url.searchParams.get('date') === '2026-09-17');
    await page.keyboard.press('Escape');
    await expect(choose).toBeFocused();
    await expect(choose).toHaveText('Exclude · 2');
    await expect(page.getByLabel('Selected tags')).toHaveCount(0);
    await page.reload();
    await openFilters();
    await expect(choose).toHaveText('Exclude · 2');
    await choose.click();
    await expect(exclude).toHaveAttribute('aria-pressed', 'true');
    await expect(holiday).toHaveAttribute('aria-pressed', 'true');
    await expect(archived).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Clear Exclude tags filter' }).click();
    await expect(page).toHaveURL('/finance/transactions?date=2026-09-17');
    await page.reload();
    await openFilters();
    await expect(choose).toHaveText('Choose tags');
});

test('keyboard can exclude before picking a tag and deselecting the last tag resets matching', async ({ page }, info) => {
    await page.goto('/finance/transactions?direction=expense');
    if (info.project.name === 'mobile') await page.getByRole('button', { name: /^Filters/ }).click();
    const choose = page.getByRole('button', { name: 'Choose filter tags' });
    await choose.press('ArrowDown');
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('button', { name: 'Exclude', exact: true })).toBeFocused();
    await page.keyboard.press('Space');
    await page.keyboard.type('ho');
    await expect(page.getByRole('button', { name: 'Holiday', exact: true })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(choose).toHaveText('Exclude · 1');
    await expect(page).toHaveURL(url => url.searchParams.get('tag_mode') === 'exclude' && url.searchParams.get('tag_ids') === tripTag.id);
    await page.keyboard.press('Space');
    await expect(page).toHaveURL('/finance/transactions?direction=expense');
    await expect(page.getByRole('button', { name: 'Include', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(choose).toBeFocused();
});

test('jumps through the full tag list while scrolling only the options', async ({ page }, info) => {
    const tags = [
        { id: '10000000-0000-4000-8000-000000000010', name: 'Gifts', is_archived: false },
        ...Array.from({ length: 45 }, (_, index) => ({ id: `10000000-0000-4000-8000-${String(index + 100).padStart(12, '0')}`, name: `Tag ${String(index).padStart(2, '0')}`, is_archived: false })),
        { id: '10000000-0000-4000-8000-000000000011', name: 'Travel - Taiwan 2026', is_archived: false },
    ];
    await page.route('**/api/finance/reference-data', route => route.fulfill({ json: { data: { sources: [{ id: tagTransactions[0].source_id, name: 'Bank' }], categories: [], tags } } }));
    await page.addInitScript(transaction => { Object.assign(window, { transactionInitial: [{ ...transaction, tags: [] }] }); }, tagTransactions[0]);
    let saved = false;
    await page.route('**/api/finance/transactions', route => { saved = true; return route.fulfill({ json: { data: tagTransactions[0] } }); });
    await page.goto('/finance/transactions/edit?id=' + tagTransactions[0].id);
    await page.getByRole('button', { name: 'Choose tags', exact: true }).click();
    const popup = page.getByRole('group', { name: 'Tags', exact: true });
    await expect(popup.locator('input')).toHaveCount(0);
    await expect(popup.locator('button[data-tag-name]')).toHaveCount(tags.length);
    const before = await page.evaluate(() => scrollY);
    await page.keyboard.press('t');
    await page.keyboard.press('r');
    const travel = popup.getByRole('button', { name: 'Travel - Taiwan 2026', exact: true });
    await expect(travel).toBeFocused();
    await expect(travel).toBeInViewport({ ratio: 1 });
    await expect(travel).toHaveAttribute('aria-pressed', 'false');
    expect(await travel.evaluate(button => button.parentElement!.scrollTop)).toBeGreaterThan(0);
    expect(await page.evaluate(() => scrollY)).toBe(before);
    expect(saved).toBe(false);
    await popup.screenshot({ path: info.outputPath('tag-picker-typeahead.png') });
    await page.keyboard.press('Enter');
    await expect(travel).toHaveAttribute('aria-pressed', 'true');
    expect(saved).toBe(false);
    await expect(popup.getByRole('button', { name: /^(Clear tags|Done)$/ })).toHaveCount(0);
    await page.keyboard.press('Shift+Tab');
    const choose = page.getByRole('button', { name: 'Choose tags', exact: true });
    await expect(choose).toBeFocused();
    await expect(popup).toHaveCount(0);
    await choose.click();
    await expect(travel).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('textbox', { name: 'Currency', exact: true })).toBeFocused();
    await expect(popup).toHaveCount(0);
});

test('creates new tags in Settings and selects them from the field-free dropdown', async ({ page }) => {
    const created = { id: '10000000-0000-4000-8000-000000000003', name: 'New trip', is_archived: false };
    let didCreate = false;
    await page.route('**/api/finance/reference-data', route => route.fulfill({ json: { data: { sources: [{ id: tagTransactions[0].source_id, name: 'Bank' }], categories: [], tags: didCreate ? [tripTag, created] : [tripTag] } } }));
    await page.route('**/api/finance/tags', route => {
        expect(route.request().method()).toBe('POST');
        expect(route.request().postDataJSON()).toEqual({ name: created.name });
        didCreate = true;
        return route.fulfill({ json: { data: created } });
    });
    await page.goto('/finance/settings?section=tags');
    await page.getByRole('textbox', { name: 'Name' }).fill(created.name);
    await page.getByRole('textbox', { name: 'Name' }).press('Enter');
    await expect(page.getByText(created.name, { exact: true })).toBeVisible();
    await page.goto('/finance/transactions/edit?id=' + tagTransactions[0].id);
    await page.getByRole('button', { name: 'Choose tags', exact: true }).click();
    await page.keyboard.press('n');
    await expect(page.getByRole('button', { name: created.name, exact: true })).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.getByLabel('Selected tags')).toContainText(created.name);
    expect(didCreate).toBe(true);
});
