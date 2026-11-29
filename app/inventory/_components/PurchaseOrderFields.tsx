'use client';

import { Input } from '@/components/atoms/Input';
import { Textarea } from '@/components/atoms/Textarea';
import type { InventoryOrderDetails } from '@/lib/types';

export function PurchaseOrderFields({ details, onChange }: {
    details: InventoryOrderDetails;
    onChange: (details: InventoryOrderDetails) => void;
}) {
    return <details className="rounded-md border border-border-default px-3">
        <summary className="cursor-pointer py-3 text-sm font-semibold">Order details</summary>
        <div className="space-y-3 pb-3">
            <div className="grid gap-3 sm:grid-cols-2">
                <Input label="Store name" value={details.store_name ?? ''} maxLength={120}
                    onValueChange={(store_name) => onChange({ ...details, store_name })} />
                <Input label="Order reference" value={details.order_reference ?? ''} maxLength={120}
                    onValueChange={(order_reference) => onChange({ ...details, order_reference })} />
            </div>
            <Textarea label="Notes" value={details.notes ?? ''} maxLength={1000}
                onChange={(event) => onChange({ ...details, notes: event.target.value })} />
        </div>
    </details>;
}
