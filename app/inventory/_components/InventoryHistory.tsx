'use client';
import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { ActionMenu } from '@/components/molecules/ActionMenu';
import { Button } from '@/components/atoms/Button';
import type { InventoryData, InventoryPurchase, InventoryReceipt } from '@/lib/types';
import { inventoryDateLabel, inventoryReceipts, money, quantityText } from '@/lib/inventory/core/values';
import type { StockActionChoice } from './StockAction';

export function UsageHistory({ data, productId, onAction }: { data: InventoryData; productId?: string; onAction: (choice: StockActionChoice) => void }) {
    const items = new Map(data.purchases.filter((item) => !productId || item.product_id === productId).map((item) => [item.id, item]));
    const usages = data.usages.filter((usage) => items.has(usage.purchase_id));
    return <div className="space-y-3">{!usages.length && <p className="text-sm text-text-secondary">No usage recorded yet.</p>}
        {usages.map((usage) => {
            const item = items.get(usage.purchase_id)!;
            return <div key={usage.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border-default p-3">
                <div className="min-w-0"><p className="break-words font-semibold">{item.snapshot.product_name} · {item.snapshot.variant_label}</p><p className="text-sm text-text-secondary">{usage.status === 'in_use' ? 'In use' : 'Finished'} · Started {usage.started_on ?? 'on an unknown date'}{usage.finished_on ? ` · Finished ${usage.finished_on}` : ''}</p>
                    {usage.status === 'finished' && usage.started_on && usage.finished_on && <p className="text-xs text-text-secondary">{Math.max(1, Math.round((Date.parse(usage.finished_on) - Date.parse(usage.started_on)) / 86400000))} days of use</p>}</div>
                <div className="flex flex-wrap gap-2">{usage.status === 'in_use' && <Button onClick={() => onAction({ action: 'finish', usage })}>Finished</Button>}
                    <Button variant="secondary" onClick={() => onAction({ action: 'edit_usage', usage })}>Edit dates</Button></div>
            </div>;
        })}
    </div>;
}
const normalizeSearch = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function PurchaseHistory({ data, productId, purchaseDate, search, canLinkFinance, onLink, onEdit, onDelete }: {
    data: InventoryData;
    productId?: string;
    purchaseDate: string;
    search: string;
    canLinkFinance: boolean;
    onLink: (purchase: InventoryReceipt) => void;
    onEdit: (purchase: InventoryReceipt) => void;
    onDelete: (purchase: InventoryReceipt) => void;
}) {
    const groupId = useId();
    const itemsByReceipt = new Map<string, InventoryPurchase[]>();
    for (const item of data.purchases) {
        const items = itemsByReceipt.get(item.receipt_id);
        if (items) items.push(item);
        else itemsByReceipt.set(item.receipt_id, [item]);
    }
    const searchTerms = normalizeSearch(search).trim().split(/\s+/).filter(Boolean);
    const receiptsByDate = new Map<string | null, {
        purchase: InventoryReceipt;
        items: InventoryPurchase[];
        visibleItems: InventoryPurchase[];
        previewItems: InventoryPurchase[];
    }[]>();
    for (const purchase of inventoryReceipts(data)) {
        if (purchaseDate && purchase.purchased_on !== purchaseDate) continue;
        const items = itemsByReceipt.get(purchase.id) ?? [];
        const visibleItems = productId ? items.filter((item) => item.product_id === productId) : items;
        const orderSearch = normalizeSearch([purchase.bundle_title, purchase.store_name, purchase.order_reference].join(' '));
        const previewItems = searchTerms.length ? visibleItems.filter(({ snapshot }) => {
            const candidate = `${orderSearch} ${normalizeSearch(`${snapshot.product_name} ${snapshot.variant_label}`)}`;
            return searchTerms.every(term => candidate.includes(term));
        }) : visibleItems;
        if (!previewItems.length) continue;
        const receipt = { purchase, items, visibleItems, previewItems };
        const group = receiptsByDate.get(purchase.purchased_on);
        if (group) group.push(receipt);
        else receiptsByDate.set(purchase.purchased_on, [receipt]);
    }

    if (!receiptsByDate.size) return <p role="status" className="text-sm text-text-secondary">
        {productId || purchaseDate || searchTerms.length ? 'No purchases match your filters.' : 'No purchases recorded yet.'}
    </p>;

    const days = [...receiptsByDate].sort(([a], [b]) => (b ?? '').localeCompare(a ?? ''));
    return <div className="space-y-6">
        {days.map(([date, receipts]) => {
            const headingId = `${groupId}-${date ?? 'unknown'}`;
            return <section key={headingId} aria-labelledby={headingId} className="space-y-2">
                <h2 id={headingId} className="text-base font-bold">{inventoryDateLabel(date)}</h2>
                {receipts.map(({ purchase, items, visibleItems, previewItems }) => (
                    <PurchaseHistoryRow key={`${productId ?? 'all'}:${purchase.id}`} purchase={purchase} items={items} visibleItems={visibleItems} previewItems={previewItems}
                        onEdit={() => onEdit(purchase)} onLink={canLinkFinance ? () => onLink(purchase) : undefined}
                        onDelete={() => onDelete(purchase)} />
                ))}
            </section>;
        })}
    </div>;
}

function PurchaseHistoryRow({ purchase, items, visibleItems, previewItems, onEdit, onLink, onDelete }: {
    purchase: InventoryReceipt;
    items: InventoryPurchase[];
    visibleItems: InventoryPurchase[];
    previewItems: InventoryPurchase[];
    onEdit: () => void;
    onLink?: () => void;
    onDelete: () => void;
}) {
    const [expanded, setExpanded] = useState(false);
    const itemsId = useId();
    const existingStock = purchase.kind === 'existing';
    const date = inventoryDateLabel(purchase.purchased_on);
    const productNames = [...new Set(previewItems.map(item => item.snapshot.product_name))];
    const names = productNames.slice(0, 3).join(', ') + (productNames.length > 3 ? '…' : '');
    const preview = purchase.bundle_title?.trim() || names;
    const variant = previewItems.length === 1 ? previewItems[0].snapshot.variant_label : '';
    const match = purchase.bundle_title && previewItems.length < items.length ? names : '';
    const details = [match, variant, purchase.store_name, purchase.order_reference].filter(Boolean).join(' · ');
    const knownPrices = items.flatMap((item) => item.total_paid === null ? [] : [item.total_paid]);
    const total = knownPrices.reduce((sum, price) => sum + price, 0);
    const amount = knownPrices.length ? money(total) : 'Price unknown';
    const partialTotal = knownPrices.length > 0 && knownPrices.length < items.length;
    const summary = [`${existingStock ? 'Existing stock' : 'Purchase'} · ${date}`, preview, details, amount, partialTotal ? 'Known total' : ''].filter(Boolean).join(' ');

    return <section className="rounded-lg border border-border-default bg-bg-surface">
        <div className="flex items-center gap-1 pr-1 sm:pr-2">
            <h3 className="min-w-0 flex-1">
                <button type="button" aria-label={summary} aria-expanded={expanded} aria-controls={itemsId}
                    onClick={(event) => {
                        if (event.detail <= 1) setExpanded((open) => !open);
                    }}
                    onDoubleClick={() => {
                        // Restore the disclosure state changed by the first click.
                        setExpanded((open) => !open);
                        onEdit();
                    }}
                    className="flex min-h-14 w-full cursor-pointer select-none items-center gap-2 rounded-md px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-border-strong sm:gap-3">
                    <ChevronDown size={16} aria-hidden="true" className={`shrink-0 ${expanded ? 'rotate-180' : ''}`} />
                    <span className="min-w-0 flex-1">
                        <span className="line-clamp-3 break-words text-sm font-semibold sm:line-clamp-2">{preview}</span>
                        {(existingStock || details) && <span className="block break-words text-xs text-text-secondary">
                            {[existingStock ? 'Existing stock' : '', details].filter(Boolean).join(' · ')}
                        </span>}
                    </span>
                    <span className="shrink-0 text-right">
                        <span className="block text-sm font-semibold tabular-nums">{amount}</span>
                        {partialTotal && <span className="block text-xs font-normal text-text-secondary">Known total</span>}
                    </span>
                </button>
            </h3>
            <ActionMenu portal label="Purchase actions" items={[
                { label: 'Edit purchase', onSelect: onEdit },
                ...(onLink ? [{ label: purchase.finance_transaction_id ? 'Change Finance link' : 'Link Finance expense', onSelect: onLink }] : []),
                { label: 'Delete purchase', onSelect: onDelete },
            ]} />
        </div>
        <div id={itemsId} hidden={!expanded}>
            {expanded && purchase.notes && <p className="whitespace-pre-wrap break-words border-t border-border-subtle px-3 py-2 text-sm text-text-secondary">{purchase.notes}</p>}
            {expanded && <ul className="divide-y divide-border-subtle border-t border-border-subtle px-3">
                {visibleItems.map((item) => <li key={item.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                        <p className="break-words font-semibold">{item.snapshot.product_name} · {item.snapshot.variant_label}</p>
                        <p className="text-text-secondary">
                            {item.purchased_quantity} purchased × {item.snapshot.pack_quantity} {item.snapshot.item_label} · {quantityText(item.original_units * item.snapshot.size, item.snapshot.unit === 'count' ? item.snapshot.item_label : item.snapshot.unit)}
                            {item.snapshot.sheets_per_item ? ` · ${item.snapshot.sheets_per_item} sheets each` : ''}
                        </p>
                        {item.total_paid !== null && <p className="text-xs text-text-secondary">
                            {money(item.total_paid / item.original_units)} / item
                            {item.snapshot.unit !== 'count' ? ` · ${money(item.total_paid / (item.original_units * item.snapshot.size) * 100)} / 100 ${item.snapshot.unit}` : ''}
                        </p>}
                    </div>
                    <span className="shrink-0 tabular-nums">{item.total_paid === null ? 'Price unknown' : money(item.total_paid)}</span>
                </li>)}
            </ul>}
        </div>
    </section>;
}
