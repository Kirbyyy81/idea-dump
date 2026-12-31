import { expect, test } from '@playwright/test';

const event = {
    id: 'one', project_type: 'hackathon', title: 'EcoTrack', hackathon_name: 'Code Camp',
    start_date: '2025-02-28', end_date: '2025-03-02',
};

test('projects appear once by start month and stay searchable by event', async ({ page }) => {
    const rows = [
        { id: 'two', title: 'Study', project_type: 'academic', start_date: '2024-08-09' },
        event,
        { id: 'three', title: 'Garden', project_type: 'personal', start_date: '2025-03-01' },
        { id: 'four', title: 'Older', project_type: 'personal', start_date: '2025-02-01', archived: true },
        { id: 'five', title: 'Import' },
    ];
    await page.route('**/api/projects', route => route.fulfill({ json: { data: rows } }));
    await page.goto('/projects');
    const timeline = page.getByRole('region', { name: 'Project timeline' });
    await expect(timeline.locator('h2')).toHaveText(['March 2025', 'February 2025', 'August 2024', 'Undated']);
    await expect(timeline.locator('h3')).toHaveText(['Garden', 'Code Camp - EcoTrack', 'Older', 'Study', 'Import']);
    const card = timeline.getByRole('link', { name: /Code Camp/ });
    await expect(card).toHaveAttribute('href', '/projects/one');
    await expect(card).toContainText(/28 February.*2 March 2025/);
    await expect(timeline.getByText('Archived')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole('button', { name: 'Hackathons', exact: true }).click();
    await expect(timeline.getByRole('link')).toHaveCount(1);
    await page.getByLabel('Search projects').fill('camp');
    await expect(card).toBeVisible();
    await page.getByLabel('Search projects').fill('garden');
    await expect(page.getByText('No projects match your filters.')).toBeVisible();
    await page.getByText('Clear filters').click();
    await expect(timeline.getByRole('link')).toHaveCount(5);
    await page.reload();
    await expect(card).toBeVisible();
});

test('create a past hackathon with a range, then change it to a single academic date', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-02-14T04:00:00Z'));
    let saved: Record<string, unknown> | undefined;
    await page.route('**/api/projects*', async route => {
        const request = route.request();
        if (request.method() !== 'GET') saved = request.postDataJSON();
        const record = saved && { ...saved, id: event.id };
        const data = request.url().endsWith('/api/projects') && request.method() === 'GET'
            ? (record ? [record] : []) : record;
        await route.fulfill({ json: { data } });
    });
    await page.goto('/projects');
    await expect(page.getByText('No projects yet.')).toBeVisible();
    await page.getByRole('link', { name: 'Add project' }).click();
    await page.getByLabel('Project name').fill(event.title);
    const type = page.getByLabel('Project type', { exact: true });
    await type.click();
    await expect(page.getByRole('option')).toHaveText(['Hackathon', 'Personal', 'Academic']);
    await page.getByRole('option', { name: 'Hackathon' }).click();
    await page.getByRole('button', { name: 'Create Project' }).click();
    await expect(page.getByText('Enter the hackathon name.')).toBeVisible();
    await page.getByLabel('Hackathon name').fill(event.hackathon_name);
    const button = (name: string | RegExp) => page.getByRole('button', { name });
    await button(/^Start date,/).click();
    await button('Previous year').click();
    await button('Friday, 28 February 2025').click();
    await button(/^End date,/).click();
    await button('Thursday, 27 February 2025').click();
    await button('Create Project').click();
    await expect(page.getByText('End date must be on or after the start date.')).toBeVisible();
    await button(/^End date,/).click();
    await button('Next month').click();
    await button('Sunday, 2 March 2025').click();
    await button('Create Project').click();
    await expect(page).toHaveURL(/\/projects$/);
    expect(saved).toEqual({ title: event.title, project_type: event.project_type, hackathon_name: event.hackathon_name,
        start_date: event.start_date, end_date: event.end_date });
    await page.reload();
    await expect(page.getByText('Code Camp - EcoTrack')).toBeVisible();

    await page.goto('/projects/one/edit');
    await expect(page.getByLabel('Hackathon name')).toHaveValue('Code Camp');
    await type.click();
    await page.getByRole('option', { name: 'Academic' }).click();
    await expect(page.getByLabel('Hackathon name')).toHaveCount(0);
    await button(/^End date,/).click();
    await button('Clear End date').click();
    await button('Save Changes').click();
    await expect(page).toHaveURL(/\/projects\/one$/);
    expect(saved).toEqual({ id: 'one', title: event.title, project_type: 'academic', start_date: event.start_date,
        end_date: null, hackathon_name: null });
});
