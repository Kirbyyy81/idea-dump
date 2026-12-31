import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { InventoryClient } from '@/app/inventory/_components/InventoryClient';
import { inventoryToday } from '@/lib/inventory/core/values';
import { inventoryFixture, inventoryIds as id } from '../fixtures/inventory';

const mocks = vi.hoisted(() => ({ replace: vi.fn(), request: vi.fn(), toast: vi.fn() }));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ replace: mocks.replace }),
    useSearchParams: () => new URLSearchParams({ product: id.tissues }),
}));
vi.mock('@/components/organisms/AppShell', () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/lib/contexts/AccessContext', () => ({ useAccess: () => ({ userId: 'owner' }) }));
vi.mock('@/lib/contexts/AlertContext', () => ({ useAlert: () => ({ showSuccessToast: mocks.toast }) }));
vi.mock('@/lib/inventory/core/client', async original => ({
    ...await original<typeof import('@/lib/inventory/core/client')>(), inventoryRequest: mocks.request,
}));

beforeEach(() => {
    vi.clearAllMocks();
    mocks.request.mockReset();
});

function openSheet(data = inventoryFixture) {
    render(<InventoryClient initialData={data} canLinkFinance={false} view="quick-action" />);
}

const sheet = () => within(screen.getByRole('dialog'));
const click = (name: string | RegExp) => fireEvent.click(sheet().getByRole('button', { name }));

it('opens the action chooser even with a product query and routes to Add stock without writing', () => {
    openSheet();
    expect(sheet().getByRole('heading', { name: 'Inventory' })).toBeTruthy();
    click('Add stock');
    expect(mocks.replace).toHaveBeenCalledWith('/inventory/add-stock');
    expect(mocks.request).not.toHaveBeenCalled();
});

it('wraps keyboard focus inside the sheet and distinguishes the backdrop from the panel', async () => {
    openSheet();
    const panel = screen.getByRole('dialog');
    await waitFor(() => expect(document.activeElement).toBe(panel));
    fireEvent.keyDown(panel, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(sheet().getByRole('button', { name: 'Start using' }));
    fireEvent.click(panel);
    expect(mocks.replace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss dialog' }));
    expect(mocks.replace).toHaveBeenCalledWith('/inventory');
});

it('offers Add stock when every purchase has already been opened', () => {
    openSheet({ ...inventoryFixture, purchases: inventoryFixture.purchases.filter(item => !item.unopened_units) });
    click('Start using');
    expect(sheet().getByRole('status').textContent).toBe('No unopened stock available.');
    click('Add stock');
    expect(mocks.replace).toHaveBeenCalledWith('/inventory/add-stock');
});

it('searches by brand, totals unopened variants and preserves the search on Back', () => {
    const data = structuredClone(inventoryFixture);
    data.products[0].name = 'Shampoo';
    openSheet(data);
    click('Start using');
    const search = sheet().getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'missing' } });
    expect(sheet().getByText('No matching products.')).toBeTruthy();
    fireEvent.change(search, { target: { value: ' DOVE ' } });
    expect(sheet().queryByText('Tissues')).toBeNull();
    click(/Shampoo\s*Dove\s*3 unopened/);
    expect(sheet().getByRole('combobox', { name: 'Purchased item' })).toBeTruthy();
    click('Back');
    expect(sheet().getByRole('searchbox')).toHaveProperty('value', ' DOVE ');
    click('Back');
    click('Close');
    expect(mocks.replace).toHaveBeenCalledWith('/inventory');
    expect(mocks.request).not.toHaveBeenCalled();
});

it('starts usage for the chosen batch and returns to the shelf only after a successful save', async () => {
    mocks.request.mockRejectedValueOnce(new Error('Could not save')).mockResolvedValueOnce({ id: 'usage' });
    openSheet();
    click('Start using');
    click(/Dove Shampoo/);
    fireEvent.click(sheet().getByRole('combobox', { name: 'Purchased item' }));
    fireEvent.click(screen.getByRole('option', { name: /250 ml bottle/ }));
    click('Start using');
    expect(await screen.findByText('Could not save')).toBeTruthy();
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(mocks.toast).not.toHaveBeenCalled();
    click('Start using');
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/inventory'));
    expect(mocks.request).toHaveBeenCalledTimes(2);
    expect(mocks.request).toHaveBeenLastCalledWith('/api/inventory', expect.objectContaining({
        method: 'POST', body: JSON.stringify({ action: 'start', payload: { purchase_id: id.smallBatch, started_on: inventoryToday() } }),
    }));
    expect(mocks.toast).toHaveBeenCalledWith('Usage started.');
    expect(screen.queryByRole('dialog')).toBeNull();
});
