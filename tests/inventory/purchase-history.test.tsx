import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { InventoryClient } from '@/app/inventory/_components/InventoryClient';
import { MergePurchaseForm } from '@/app/inventory/_components/ManagePurchase';
import { inventoryReceipts } from '@/lib/inventory/core/values';
import { inventoryFixture, inventoryIds as id } from '../fixtures/inventory';

const mocks = vi.hoisted(() => ({ replace: vi.fn(), request: vi.fn(), search: '' }));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ replace: mocks.replace }),
    useSearchParams: () => new URLSearchParams(mocks.search),
}));
vi.mock('@/components/organisms/AppShell', () => ({
    AppShell: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/lib/inventory/core/client', async original => ({
    ...await original<typeof import('@/lib/inventory/core/client')>(), inventoryRequest: mocks.request,
}));

const mergeFixture = {
    ...inventoryFixture,
    purchases: inventoryFixture.purchases.map(item => item.receipt_id === id.oldPurchase
        ? { ...item, purchased_on: '2026-10-01' }
        : item),
};

const page = (data = inventoryFixture) => <InventoryClient initialData={data} canLinkFinance view="purchases" />;
const purchaseButton = () => screen.getAllByRole('button', { name: /^Purchase ·/ })[0];

async function select(label: string, option: string | RegExp) {
    fireEvent.click(screen.getByRole('combobox', { name: label }));
    fireEvent.click(await screen.findByRole('option', { name: option }));
}

beforeEach(() => {
    mocks.replace.mockClear();
    mocks.request.mockReset();
    mocks.search = '';
});

it('groups separate receipts by purchase date, newest date first and unknown dates last', () => {
    const older = inventoryFixture.purchases.find(item => item.id === id.oldBatch)!;
    const undated = { ...older, id: 'undated-item', receipt_id: 'undated-receipt', kind: 'existing' as const,
        purchased_on: null, receipt_created_at: '2026-11-02T00:00:00Z' };
    const sameDay = { ...older, id: 'same-day-item', receipt_id: 'same-day-receipt', purchased_on: '2026-10-01',
        receipt_created_at: '2026-10-02T00:00:00Z', store_name: 'Second shop' };
    const backdated = { ...older, receipt_created_at: '2026-11-01T00:00:00Z' };
    render(page({ ...inventoryFixture, purchases: [undated, backdated, sameDay, ...inventoryFixture.purchases.filter(item => item.receipt_id === id.purchase)] }));

    expect(screen.getAllByRole('heading', { level: 2 }).map(heading => heading.textContent)).toEqual(['1 Oct 2026', '1 Aug 2026', 'Date unknown']);
    const october = within(screen.getByRole('region', { name: '1 Oct 2026' }));
    expect(october.getAllByRole('button', { name: /^Purchase · 1 Oct 2026/ }).map(button => button.textContent))
        .toEqual([expect.stringContaining('Second shop'), expect.stringMatching(/RM\s*94\.00/)]);
    expect(within(screen.getByRole('region', { name: '1 Aug 2026' })).getByRole('button', { name: /^Purchase · 1 Aug 2026/ })).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Date unknown' })).getByRole('button', { name: /^Existing stock · Date unknown/ })).toBeTruthy();
});

it('shows the purchased variant count and total amount without a unit price breakdown', () => {
    const item = inventoryFixture.purchases[0];
    const refill = { ...item, purchased_quantity: 2, original_units: 2, total_paid: 9.6,
        snapshot: { ...item.snapshot, product_name: 'Body Wash', variant_label: 'Refill Pack', size: 900 } };
    render(page({ ...inventoryFixture, purchases: [refill] }));
    fireEvent.click(purchaseButton());
    const row = within(screen.getByRole('listitem'));
    expect(row.getByText('Body Wash · 2 Refill Pack')).toBeTruthy();
    expect(row.getByText('1,800 ml')).toBeTruthy();
    expect(row.getByText(/^RM\s*9\.60$/)).toBeTruthy();
    expect(row.queryByText(/purchased ×|\/ item|\/ 100 ml/)).toBeNull();
});

it('filters and clears purchases without losing the product or unrelated query parameters', async () => {
    mocks.search = `product=${id.shampoo}&date=2026-10-01&extra=keep`;
    const view = render(page());
    expect(screen.getAllByRole('button', { name: /^Purchase ·/ })).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 2 }).map(heading => heading.textContent)).toEqual(['1 Oct 2026']);
    fireEvent.click(purchaseButton());
    expect(screen.getByText('Dove Shampoo · 3 × 500 ml bottle')).toBeTruthy();
    expect(screen.queryByText(/Tissues · 2 × Five boxes/)).toBeNull();
    await select('Product', 'All products');
    expect(mocks.replace).toHaveBeenLastCalledWith('/inventory/purchases?date=2026-10-01&extra=keep', { scroll: false });
    fireEvent.click(screen.getByRole('button', { name: /^Purchase date,/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Friday, 2 October 2026' }));
    expect(mocks.replace).toHaveBeenLastCalledWith(`/inventory/purchases?product=${id.shampoo}&date=2026-10-02&extra=keep`, { scroll: false });
    fireEvent.click(screen.getByRole('button', { name: /^Purchase date,/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear Purchase date' }));
    expect(mocks.replace).toHaveBeenLastCalledWith(`/inventory/purchases?product=${id.shampoo}&extra=keep`, { scroll: false });

    mocks.search = 'date=2026-09-01';
    view.rerender(page());
    expect(screen.getByText('No purchases match your filters.')).toBeTruthy();
    mocks.search = 'date=invalid';
    view.rerender(page());
    expect(screen.getAllByRole('button', { name: /^Purchase ·/ })).toHaveLength(2);
    mocks.search = `product=${id.tissues}`;
    view.rerender(page());
    expect(screen.getAllByRole('button', { name: /^Purchase ·/ })).toHaveLength(1);
    await select('Product', 'All products');
    expect(mocks.replace).toHaveBeenLastCalledWith('/inventory/purchases', { scroll: false });
    view.unmount();
    mocks.search = '';
    render(page({ ...inventoryFixture, purchases: [] }));
    expect(screen.getByText('No purchases recorded yet.')).toBeTruthy();
});

it.each([true, false])('merges through the purchase editor and handles refresh success %s', async succeeds => {
    const merged = {
        ...mergeFixture,
        purchases: mergeFixture.purchases.map(item => ({ ...item, receipt_id: id.purchase, revision: 2 })),
    };
    mocks.request.mockImplementation(async (_url, init) => {
        if (init) return { id: id.purchase };
        if (!succeeds) throw new Error('Temporarily unavailable');
        return merged;
    });
    render(page(mergeFixture));
    const row = purchaseButton();
    fireEvent.click(row, { detail: 1 });
    fireEvent.click(row, { detail: 2 });
    fireEvent.doubleClick(row);
    expect(row.getAttribute('aria-expanded')).toBe('false');
    const editor = screen.getByRole('dialog', { name: 'Edit purchase' });
    const merge = within(editor).getByRole('button', { name: 'Merge purchases' });
    const notes = within(editor).getByRole('textbox', { name: 'Notes' });
    fireEvent.change(notes, { target: { value: 'Unsaved' } });
    expect((merge as HTMLButtonElement).disabled).toBe(true);
    expect(within(editor).getByText('Save your changes before merging.')).toBeTruthy();
    fireEvent.change(notes, { target: { value: '' } });
    fireEvent.click(merge);
    fireEvent.click(within(editor).getByRole('button', { name: 'Back to edit' }));
    await waitFor(() => expect(document.activeElement).toBe(within(editor).getByRole('button', { name: 'Merge purchases' })));
    fireEvent.click(within(editor).getByRole('button', { name: 'Merge purchases' }));
    await select('Purchase to merge into this receipt', /1 line/);
    fireEvent.click(within(editor).getByRole('button', { name: 'Merge purchases' }));
    await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(2));
    expect(JSON.parse(mocks.request.mock.calls[0][1].body)).toEqual({
        action: 'merge_purchases', payload: { receipt_id: id.purchase, revision: 1, source_receipt_id: id.oldPurchase, source_revision: 1 },
    });
    if (succeeds) {
        const savedEditor = await screen.findByRole('dialog', { name: 'Edit purchase' });
        expect(within(savedEditor).getAllByRole('region', { name: /^Purchase item/ })).toHaveLength(4);
        expect(screen.getByText('Purchases merged.')).toBeTruthy();
    } else {
        expect(await screen.findByText(/Saved successfully, but the latest stock could not load/)).toBeTruthy();
        expect(screen.queryByRole('dialog', { name: 'Edit purchase' })).toBeNull();
    }
});

it('blocks merges when details disagree or Finance access is required', async () => {
    const data = {
        ...mergeFixture,
        purchases: mergeFixture.purchases.map(item => ({
            ...item,
            store_name: item.receipt_id === id.oldPurchase ? 'Another shop' : 'Original shop',
            finance_transaction_id: item.receipt_id === id.oldPurchase ? id.oldPurchase : null,
        })),
    };
    const purchase = inventoryReceipts(data).find(item => item.id === id.purchase)!;
    const onMerge = vi.fn();
    render(<MergePurchaseForm purchase={purchase} data={data} canLinkFinance={false} busy={false} error="" onBack={vi.fn()} onMerge={onMerge} />);
    await select('Purchase to merge into this receipt', /Another shop/);
    expect(screen.getByText(/Resolve the conflicting order details/)).toBeTruthy();
    expect(screen.getByText(/Finance access is required/)).toBeTruthy();
    const submit = screen.getByRole('button', { name: 'Merge purchases' }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.submit(submit.form!);
    expect(onMerge).not.toHaveBeenCalled();
});

it('shows when no other receipt can merge and prevents exceeding the receipt line limit', async () => {
    const purchase = inventoryReceipts(inventoryFixture).find(item => item.id === id.purchase)!;
    const onMerge = vi.fn();
    const props = { purchase, canLinkFinance: true, busy: false, error: '', onBack: vi.fn(), onMerge };
    const view = render(<MergePurchaseForm {...props} data={inventoryFixture} />);
    expect(screen.getByText('No other receipts have the same date and stock source.')).toBeTruthy();

    const source = mergeFixture.purchases.find(item => item.receipt_id === id.oldPurchase)!;
    const items = Array.from({ length: 47 }, (_, index) => ({ ...source, id: `extra-${index}`, total_paid: null }));
    view.rerender(<MergePurchaseForm {...props} data={{ ...mergeFixture, purchases: [...mergeFixture.purchases, ...items] }} />);
    await select('Purchase to merge into this receipt', /48 lines/);
    expect(screen.getByRole('alert').textContent).toBe('A merged purchase can have up to 50 lines.');
    expect((screen.getByRole('button', { name: 'Merge purchases' }) as HTMLButtonElement).disabled).toBe(true);
});
