import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import NewFilmRollPage from '@/app/film/new-roll/page';
import FilmJournalPage from '@/app/film/page';
import FilmRollDetailPage from '@/app/film/rolls/[id]/page';

const push = vi.fn();
const alerts = { showSuccess: vi.fn(), showSuccessToast: vi.fn(), showError: vi.fn() };
const params = new URLSearchParams();
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push }),
    useSearchParams: () => params,
    useParams: () => ({ id: 'one' }),
}));
vi.mock('@/lib/contexts/AlertContext', () => ({ useAlert: () => alerts }));
vi.mock('@/components/organisms/AppShell', () => ({
    AppShell: ({ children, headerAction }: { children: ReactNode; headerAction?: ReactNode }) => (
        <>{headerAction}{children}</>
    ),
}));

const camera = {
    id: 'one', product_type: 'DISPOSABLE', brand: 'Kodak', film_name: 'FunSaver',
    format: '35mm', iso: 800, status: 'UNUSED', exposures: 27, frames_taken: 0, has_flash: true,
};
const film = {
    id: 'two', brand: 'Kodak', film_name: 'Gold 200', product_type: 'ROLL',
    status: 'FINISHED', camera_id: 'slr', format: '35mm', iso: 200, frames_taken: 36,
};
const requests = vi.fn<(path: string, init?: RequestInit) => Response>();
const data = (value: unknown) => Response.json({ data: value });

beforeEach(() => {
    vi.clearAllMocks();
    params.delete('step');
    vi.stubGlobal('ResizeObserver', class {
        observe() {}
        disconnect() {}
    });
    vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
        if (path === '/api/film/cameras') return data([{ id: 'slr', name: 'My SLR' }]);
        return requests(path, init);
    });
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

function choose(name: string, option: string) {
    fireEvent.click(screen.getByRole('combobox', { name }));
    fireEvent.click(screen.getByRole('option', { name: option }));
}

function change(label: string, value: string) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function submit() {
    fireEvent.click(screen.getByRole('button', { name: 'Place on Shelf' }));
}

describe('film registration', () => {
    it('keeps purchase details but drops the camera assignment when switching to a disposable', async () => {
        requests.mockReturnValue(data(camera));
        render(<NewFilmRollPage />);
        fireEvent.click(screen.getByText('Assign later'));
        fireEvent.click(await screen.findByRole('option', { name: 'My SLR' }));
        change('Purchase price', '38.50');
        change('Purchase notes', 'Weekend');
        choose('Product type', 'Disposable camera');
        choose('Film brand', 'Kodak');
        choose('Camera model', 'FunSaver');
        expect(screen.getByAltText('Kodak FunSaver disposable camera').getAttribute('src')).toBe('/film-cameras/kodak-funsaver.jpg');
        expect(screen.queryByText('My SLR')).toBeNull();
        expect(screen.getByDisplayValue('27')).toBeTruthy();
        change('Exposures', '39');
        choose('Built-in flash', 'No');
        submit();
        await waitFor(() => expect(push).toHaveBeenCalledWith('/film/rolls/one'));
        const [[url, init]] = requests.mock.calls;
        expect(url).toBe('/api/film/rolls');
        expect(init?.method).toBe('POST');
        const body = JSON.parse(String(init?.body));
        expect(body).toMatchObject({
            product_type: 'DISPOSABLE', film_name: 'FunSaver', iso: 800, exposures: 39,
            has_flash: false, camera_id: null, purchase_price: 38.5, notes: 'Weekend',
        });
        expect(body).not.toHaveProperty('status');
    });

    it('clears model defaults for custom cameras and shows a failed save without navigating', async () => {
        render(<NewFilmRollPage />);
        choose('Product type', 'Disposable camera');
        choose('Film brand', 'Fujifilm');
        choose('Camera model', 'Simple Ace');
        expect(screen.getByAltText('Fujifilm Simple Ace disposable camera')).toBeTruthy();
        choose('Camera model', 'Other model');
        change('Camera model *', 'Special edition');
        expect(screen.queryByDisplayValue('27')).toBeNull();
        requests.mockReturnValue(Response.json({ error: 'Could not save camera' }, { status: 400 }));
        submit();
        await screen.findByText('Could not save camera');
        expect(JSON.parse(String(requests.mock.calls[0][1]?.body))).toMatchObject({
            exposures: null, has_flash: null, film_name: 'Special edition',
        });
        expect(push).not.toHaveBeenCalled();
    });

    it('offers rolls separately and preserves a manually entered ISO', async () => {
        requests.mockReturnValue(data(film));
        render(<NewFilmRollPage />);
        choose('Film brand', 'Kodak');
        change('ISO *', '100');
        fireEvent.click(screen.getByRole('combobox', { name: 'Film name' }));
        expect(screen.queryByRole('option', { name: 'FunSaver' })).toBeNull();
        fireEvent.click(screen.getByRole('option', { name: 'Gold 200' }));
        expect(screen.getByAltText('Kodak Gold 200 label')).toBeTruthy();
        submit();
        await waitFor(() => expect(push).toHaveBeenCalledWith('/film/rolls/two'));
        expect(JSON.parse(String(requests.mock.calls[0][1]?.body))).toMatchObject({
            product_type: 'ROLL', iso: 100, has_flash: null,
        });
    });
});

describe('mixed film shelf', () => {
    it('starts disposables below the rolls even when all items could fit on one row', async () => {
        requests.mockReturnValue(data([
            camera, film, { ...camera, id: 'three' }, { ...film, id: 'four' },
        ]));
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
            .mockReturnValue(new DOMRect(0, 0, 1200, 500));
        render(<FilmJournalPage />);
        const library = await screen.findByRole('region', { name: 'Roll Library' });
        const rows = Array.from(library.querySelectorAll<HTMLElement>('[data-film-row]'));
        expect(rows.map(row => within(row).getAllByRole('link', { name: /^Open / })
            .map(link => link.getAttribute('href')))).toEqual([
            ['/film/rolls/two', '/film/rolls/four'],
            ['/film/rolls/one', '/film/rolls/three'],
        ]);
    });

    it('clears the reusable camera filter and keeps disposable models out of the camera collection', async () => {
        requests.mockReturnValue(data([film, camera, {
            ...camera, id: 'custom', brand: 'Custom', film_name: 'Pocket', exposures: null, has_flash: null,
        }]));
        render(<FilmJournalPage />);
        const shelf = within(await screen.findByRole('region', { name: 'Roll Library' }));
        expect(shelf.getByText('3 of 3 items')).toBeTruthy();
        const label = shelf.getByAltText('Kodak Gold 200 label');
        expect(label.getAttribute('src')).toBe('/film-labels/kodak-gold-200-v2.webp');
        expect(Number.parseFloat(label.style.width)).toBeGreaterThan(100);
        const disposables = shelf.getAllByRole('link', { name: /disposable camera$/ });
        expect(disposables.map(link => link.textContent)).toEqual(['', '']);
        expect(shelf.getByRole('link', { name: /Open Custom Pocket/ }).querySelector('img')).toBeNull();
        expect(within(screen.getByRole('region', { name: 'Camera Collection' })).queryByText(/FunSaver/)).toBeNull();
        fireEvent.click(screen.getByText('All cameras'));
        fireEvent.click(screen.getByRole('option', { name: 'My SLR' }));
        expect(shelf.getByText('1 of 3 items')).toBeTruthy();
        choose('Product type', 'Disposable cameras');
        expect(shelf.getByText('2 of 3 items')).toBeTruthy();
        expect(shelf.getByRole('link', { name: /Open Kodak FunSaver/ }).getAttribute('href')).toBe('/film/rolls/one');
        fireEvent.change(screen.getByPlaceholderText('Search'), { target: { value: 'Gold' } });
        expect(shelf.getByText('No matches for these filters.')).toBeTruthy();
        choose('Product type', 'Film rolls');
        expect(shelf.getByRole('link', { name: 'Open Gold 200 roll' })).toBeTruthy();
    });
});

describe('film detail actions', () => {
    it('saves exposure edits separately from advancing a stage, even at the frame limit', async () => {
        const item = { ...camera };
        requests.mockImplementation((_, init) => {
            if (init?.method === 'PUT') Object.assign(item, JSON.parse(String(init.body)));
            return data(item);
        });
        render(<FilmRollDetailPage />);
        await screen.findByText('Start shooting');
        expect(screen.queryByText('No camera selected')).toBeNull();
        change('Exposures', '39');
        change('Frames taken', '39');
        fireEvent.click(screen.getByText('Save changes'));
        await waitFor(() => expect(alerts.showSuccess).toHaveBeenCalled());
        const saved = JSON.parse(String(requests.mock.calls[1][1]?.body));
        expect(saved).toMatchObject({ frames_taken: 39, exposures: 39, camera_id: null });
        expect(saved).not.toHaveProperty('status');
        alerts.showSuccess.mockClear();
        fireEvent.click(screen.getByText('Start shooting'));
        await screen.findByText('Finish shooting');
        expect(alerts.showSuccessToast).toHaveBeenCalledWith('Stage updated to Shooting.');
        expect(JSON.parse(String(requests.mock.calls.at(-1)?.[1]?.body))).toEqual({ id: 'one', status: 'SHOOTING' });
        fireEvent.click(screen.getByText('Finish shooting'));
        await screen.findByText('Send to lab');
        expect(alerts.showSuccessToast).toHaveBeenLastCalledWith('Stage updated to Finished.');
        expect(alerts.showSuccess).not.toHaveBeenCalled();
        expect(screen.getByDisplayValue('FunSaver')).toBeTruthy();
    });

    it('keeps a roll in its current stage when a concurrent update is rejected', async () => {
        requests.mockImplementation((_, init) => init?.method === 'PUT'
            ? Response.json({ error: 'Refresh this page' }, { status: 409 })
            : data({ ...film, id: 'one' }));
        render(<FilmRollDetailPage />);
        fireEvent.click(await screen.findByText('Send to lab'));
        await screen.findByText('Refresh this page');
        expect(alerts.showSuccessToast).not.toHaveBeenCalled();
        expect(screen.getByText('Send to lab')).toBeTruthy();
        expect(screen.getByDisplayValue('Gold 200')).toBeTruthy();
    });

    it('refreshes a synced disposable without moving away from the Drive form', async () => {
        params.set('step', 'drive');
        const item = { ...camera, status: 'PROCESSING', drive_folder_id: 'folder' };
        requests.mockImplementation(path => {
            if (path.endsWith('/sync')) {
                item.status = 'PROCESSED';
                return data({ synced_count: 2, removed_count: 0 });
            }
            return data(item);
        });
        render(<FilmRollDetailPage />);
        fireEvent.click(await screen.findByText('Sync photos'));
        await screen.findByText('Processed');
        expect(screen.getByText('Sync photos')).toBeTruthy();
        expect(screen.queryByText('Mark as processed')).toBeNull();
    });
});
