'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { Select } from '@/components/atoms/Select';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { FormDialog } from '@/components/molecules/FormDialog';
import { useInventoryAction, type InventorySave } from '@/lib/inventory/core/client';
import { inventoryDateLabel, inventoryReceipts, money } from '@/lib/inventory/core/values';
import type { InventoryData, InventoryReceipt } from '@/lib/types';
import { InventoryErrorNotice } from './fields';

type Props = {
    purchase: InventoryReceipt;
    data: InventoryData;
    save: InventorySave;
    onClose: () => void;
};

export function MergePurchaseForm({ purchase, data, canLinkFinance, busy, error, onBack, onMerge }: {
    purchase: InventoryReceipt;
    data: InventoryData;
    canLinkFinance: boolean;
    busy: boolean;
    error: string;
    onBack: () => void;
    onMerge: (source: InventoryReceipt) => void;
}) {
    const [sourceId, setSourceId] = useState('');
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => { heading.current?.focus(); }, []);
    const candidates = inventoryReceipts(data).filter((receipt) => receipt.id !== purchase.id &&
        receipt.kind === purchase.kind && receipt.purchased_on === purchase.purchased_on && receipt.currency === purchase.currency);
    const source = candidates.find((receipt) => receipt.id === sourceId);
    const items = data.purchases.filter((item) => item.receipt_id === purchase.id || item.receipt_id === sourceId);
    const lineCount = items.length;
    const conflict = source && (['bundle_title', 'store_name', 'order_reference', 'notes', 'finance_transaction_id'] as const)
        .some((field) => purchase[field] && source[field] && purchase[field] !== source[field]);
    const needsFinance = !canLinkFinance && Boolean(purchase.finance_transaction_id || source?.finance_transaction_id);
    const options = candidates.map((receipt) => {
        const receiptItems = data.purchases.filter((item) => item.receipt_id === receipt.id);
        const firstItem = receiptItems[0];
        const total = receiptItems.reduce((sum, item) => sum + (item.total_paid ?? 0), 0);
        return {
            value: receipt.id,
            label: [
                receipt.bundle_title, receipt.order_reference, receipt.store_name, firstItem.snapshot.product_name,
                firstItem.snapshot.variant_label, `${receiptItems.length} ${receiptItems.length === 1 ? 'line' : 'lines'}`,
                receiptItems.every((item) => item.total_paid !== null) ? money(total) : null,
            ].filter(Boolean).join(' · '),
        };
    });

    const blocked = !source || conflict || needsFinance || lineCount > 50;
    return <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        if (!blocked) onMerge(source);
    }}>
        <h3 ref={heading} tabIndex={-1} className="font-semibold">Merge purchases</h3>
        <InventoryErrorNotice error={error} />
        <p className="text-sm text-text-secondary">
            Move items into the selected receipt from {inventoryDateLabel(purchase.purchased_on)}{purchase.order_reference ? ` · ${purchase.order_reference}` : ''}.
            {' '}The other receipt will disappear. Stock and usage history stay with their items.
        </p>
        {options.length > 0
            ? <Select label="Purchase to merge into this receipt" value={sourceId} onChange={setSourceId} options={options} disabled={busy} placeholder="Select a purchase" />
            : <p className="text-sm text-text-secondary">No other receipts have the same date and stock source.</p>}
        {source && <p className="text-sm text-text-secondary">{lineCount} lines in the merged receipt.</p>}
        {conflict && <p className="text-sm text-error" role="alert">
            {purchase.bundle_title && source.bundle_title && purchase.bundle_title !== source.bundle_title
                ? 'Clear one bundle title or make both titles match before merging.'
                : 'Resolve the conflicting order details or Finance links before merging.'}
        </p>}
        {needsFinance && <p className="text-sm text-error" role="alert">Finance access is required to merge receipts linked to an expense.</p>}
        {lineCount > 50 && <p className="text-sm text-error" role="alert">A merged purchase can have up to 50 lines.</p>}
        <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" disabled={busy} onClick={onBack}>Back to edit</Button>
            <Button type="submit" isLoading={busy} disabled={blocked}>Merge purchases</Button>
        </div>
    </form>;
}

export function DeletePurchase({ purchase, data, save, onClose }: Props) {
    const { busy, error, run } = useInventoryAction(save);
    const items = data.purchases.filter((item) => item.receipt_id === purchase.id);
    const usedItemIds = new Set(data.usages.map((usage) => usage.purchase_id));
    const hasUsage = items.some((item) => item.unopened_units !== item.original_units || usedItemIds.has(item.id));
    if (hasUsage) return <FormDialog title="Cannot delete purchase" onClose={onClose}>
        <p className="text-sm text-text-secondary">This purchase contains stock that has already been used.</p>
    </FormDialog>;

    return <>
        <ConfirmDialog isOpen title="Delete purchase?"
            description={`This permanently deletes the receipt from ${inventoryDateLabel(purchase.purchased_on)}${purchase.order_reference ? ` (${purchase.order_reference})` : ''} and removes its unopened stock.${purchase.finance_transaction_id ? ' The linked Finance expense will be kept.' : ''}`}
            confirmLabel="Delete purchase" isConfirming={busy} onCancel={onClose}
            onConfirm={() => void run({ action: 'delete_purchase', payload: { receipt_id: purchase.id, revision: purchase.revision } }, onClose)} />
        <InventoryErrorNotice error={error} />
    </>;
}
