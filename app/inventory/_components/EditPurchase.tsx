'use client';
import { useRef, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/atoms/Input';
import { Select } from '@/components/atoms/Select';
import { FormDialog } from '@/components/molecules/FormDialog';
import type { InventoryData, InventoryReceipt, InventoryExpense, InventoryOrderDetails } from '@/lib/types';
import { useInventoryAction, type InventorySave } from '@/lib/inventory/core/client';
import { inventoryToday, money, quantityText } from '@/lib/inventory/core/values';
import { InventoryDate, InventoryErrorNotice } from './fields';
import { PurchaseOrderFields } from './PurchaseOrderFields';
import { MergePurchaseForm } from './ManagePurchase';

export function EditPurchase({ purchase, data, save, onClose, expense, canLinkFinance }: {
    purchase: InventoryReceipt;
    data: InventoryData;
    save: InventorySave;
    onClose: () => void;
    expense?: InventoryExpense;
    canLinkFinance: boolean;
}) {
    const items = data.purchases.filter((item) => item.receipt_id === purchase.id);
    const [kind, setKind] = useState(purchase.kind);
    const [purchasedOn, setPurchasedOn] = useState(purchase.purchased_on ?? '');
    const [order, setOrder] = useState<InventoryOrderDetails>(() => ({
        bundle_title: purchase.bundle_title ?? null,
        store_name: purchase.store_name ?? null, order_reference: purchase.order_reference ?? null, notes: purchase.notes ?? null,
    }));
    const [lines, setLines] = useState(items.map((item) => ({ purchase_id: item.id, quantity: item.purchased_quantity, total_paid: expense && items.length === 1 ? Number(expense.amount) : item.total_paid })));
    const [merging, setMerging] = useState(false);
    const mergeButton = useRef<HTMLButtonElement>(null);
    const { busy, error, run } = useInventoryAction(save);
    const invalidStock = lines.some((line, index) => items[index].unopened_units + line.quantity * items[index].snapshot.pack_quantity - items[index].original_units < 0);
    const hasChanges = kind !== purchase.kind || purchasedOn !== (purchase.purchased_on ?? '')
        || (['bundle_title', 'store_name', 'order_reference', 'notes'] as const).some(field => (order[field]?.trim() || null) !== (purchase[field] ?? null))
        || lines.some((line, index) => line.quantity !== items[index].purchased_quantity || line.total_paid !== items[index].total_paid);

    if (merging) return <FormDialog title="Edit purchase" onClose={onClose} busy={busy}>
        <MergePurchaseForm purchase={purchase} data={data} canLinkFinance={canLinkFinance} busy={busy} error={error}
            onBack={() => {
                setMerging(false);
                requestAnimationFrame(() => mergeButton.current?.focus());
            }}
            onMerge={(source) => void run({ action: 'merge_purchases', payload: {
                receipt_id: purchase.id, revision: purchase.revision,
                source_receipt_id: source.id, source_revision: source.revision,
            } }, () => setMerging(false))} />
    </FormDialog>;

    return <FormDialog title="Edit purchase" onClose={onClose} busy={busy}>
        <form className="space-y-5" onSubmit={(event) => {
            event.preventDefault();
            void run({ action: 'edit_purchase', payload: { receipt_id: purchase.id, revision: purchase.revision, kind, purchased_on: purchasedOn || null, lines, ...order, ...(expense ? { finance_transaction_id: expense.id } : {}) } }, onClose);
        }}>
            <InventoryErrorNotice error={error} />
            {expense && <div className="space-y-1 rounded-md border border-border-default p-3 text-sm">
                <p className="font-semibold">{expense.merchant || 'Finance expense'} · {money(Number(expense.amount))}</p>
                <p className="text-text-secondary">{items.length === 1 ? 'Suggested price from Finance. Adjust it if the expense includes other items.' : 'Enter each item’s share of this expense. Your purchase total can differ.'} The link is saved with this purchase.</p>
            </div>}
            <fieldset disabled={busy} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Select label="Stock source" value={kind} options={[{ value: 'purchase', label: 'Purchase' }, { value: 'existing', label: 'Existing stock' }]} onChange={(value) => {
                        setKind(value as typeof kind); if (value === 'purchase' && !purchasedOn) setPurchasedOn(inventoryToday());
                    }} />
                    <InventoryDate label="Purchase date" value={purchasedOn} onChange={setPurchasedOn} optional={kind === 'existing'} />
                </div>
                <PurchaseOrderFields details={order} onChange={setOrder} isBundle={lines.length > 1} />
                {!expense && <div className="flex flex-wrap items-center gap-2">
                    <Button ref={mergeButton} type="button" variant="secondary" disabled={hasChanges}
                        onClick={() => setMerging(true)}>Merge purchases</Button>
                    {hasChanges && <p className="text-sm text-text-secondary">Save your changes before merging.</p>}
                </div>}
                {lines.map((line, index) => {
                    const item = items[index];
                    const remaining = item.unopened_units + line.quantity * item.snapshot.pack_quantity - item.original_units;
                    return <section key={line.purchase_id} aria-label={`Purchase item ${index + 1}`} className="space-y-3 rounded-md border border-border-default p-3">
                        <h3 className="break-words font-bold">{item.snapshot.product_name} · {item.snapshot.variant_label}</h3>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <Input label="Quantity purchased" required type="number" min={Math.max(1, Math.ceil((item.original_units - item.unopened_units) / item.snapshot.pack_quantity))} max={Math.min(1000, Math.floor(10000 / item.snapshot.pack_quantity))} step="1" value={line.quantity || ''}
                                onValueChange={(value) => setLines(lines.map((item, i) => i === index ? { ...item, quantity: Number(value) } : item))} />
                            <Input label="Line total (RM)" required={kind === 'purchase'} type="number" min="0" max="1000000" step="0.01" value={line.total_paid ?? ''}
                                onValueChange={(value) => setLines(lines.map((item, i) => i === index ? { ...item, total_paid: value === '' ? null : Number(value) } : item))} />
                        </div>
                        <p className="text-sm text-text-secondary">{item.snapshot.pack_quantity} {item.snapshot.item_label} per purchased pack / item · {quantityText(remaining * item.snapshot.size, item.snapshot.unit === 'count' ? item.snapshot.item_label : item.snapshot.unit)} unopened after saving</p>
                        {remaining < 0 && <p role="alert" className="text-sm text-error">Quantity cannot be reduced below stock already used.</p>}
                    </section>;
                })}
            </fieldset>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-default pt-4">
                <p className="font-bold">{lines.some((line) => line.total_paid === null) ? 'Known total' : 'Total'}: {money(lines.reduce((sum, line) => sum + (line.total_paid ?? 0), 0))}</p>
                <Button type="submit" isLoading={busy} disabled={invalidStock}>Save purchase</Button>
            </div>
        </form>
    </FormDialog>;
}
