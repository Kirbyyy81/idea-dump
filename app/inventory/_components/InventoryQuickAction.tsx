'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, PackageOpen, PackagePlus } from 'lucide-react';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/atoms/Input';
import { FormDialog } from '@/components/molecules/FormDialog';
import { useAlert } from '@/lib/contexts/AlertContext';
import { inventoryMutationOptions, inventoryRequest, type InventorySave } from '@/lib/inventory/core/client';
import type { InventoryData } from '@/lib/types';
import { StockAction } from './StockAction';

const actionClass = 'min-h-20 w-full justify-start gap-4 rounded-lg border-border-default px-4 text-base';
const iconClass = 'grid size-11 shrink-0 place-items-center rounded-md text-text-primary';

export function InventoryQuickAction({ data }: { data: InventoryData }) {
    const router = useRouter();
    const { showSuccessToast } = useAlert();
    const [picking, setPicking] = useState(false);
    const [search, setSearch] = useState('');
    const [productId, setProductId] = useState('');
    const [saved, setSaved] = useState(false);
    const close = () => router.replace('/inventory');
    const addStock = () => router.replace('/inventory/add-stock');

    if (saved) return null;

    if (!picking) return <FormDialog key="actions" title="Inventory" mobileSheet onClose={close}>
        <div className="space-y-3">
            <Button type="button" variant="secondary" className={actionClass} onClick={addStock}>
                <span className={`${iconClass} bg-pastel-olive-soft`}><PackagePlus size={24} aria-hidden="true" /></span>
                Add stock
                <ChevronRight className="ml-auto text-text-secondary" size={18} aria-hidden="true" />
            </Button>
            <Button type="button" variant="secondary" className={actionClass} onClick={() => setPicking(true)}>
                <span className={`${iconClass} bg-pastel-blue-soft`}><PackageOpen size={24} aria-hidden="true" /></span>
                Start using
                <ChevronRight className="ml-auto text-text-secondary" size={18} aria-hidden="true" />
            </Button>
        </div>
    </FormDialog>;

    if (productId) {
        const save: InventorySave = async mutation => {
            const result = await inventoryRequest<{ id: string }>('/api/inventory', inventoryMutationOptions(mutation));
            setSaved(true);
            showSuccessToast('Usage started.');
            return result;
        };
        return <StockAction choice={{ action: 'start', productId }} data={data} save={save}
            onBack={() => setProductId('')} onClose={close} />;
    }

    const unopened = new Map<string, number>();
    for (const item of data.purchases) {
        if (item.unopened_units > 0) unopened.set(item.product_id, (unopened.get(item.product_id) ?? 0) + item.unopened_units);
    }
    const query = search.trim().toLowerCase();
    const products = data.products.filter(product => unopened.has(product.id)
        && `${product.name} ${product.brand ?? ''}`.toLowerCase().includes(query));

    return <FormDialog key="products" title="Start using" mobileSheet onClose={close} onBack={() => setPicking(false)}>
        {unopened.size === 0 ? <div className="space-y-4">
            <p role="status" className="text-sm text-text-secondary">No unopened stock available.</p>
            <Button type="button" className="w-full" onClick={addStock}>Add stock</Button>
        </div> : <div className="space-y-3">
            <Input type="search" label="Search products" value={search} onValueChange={setSearch} />
            {!products.length && <p role="status" className="text-sm text-text-secondary">No matching products.</p>}
            <div className="max-h-[48dvh] divide-y divide-border-subtle overflow-y-auto overscroll-contain">
                {products.map(product => <Button key={product.id} type="button" variant="ghost"
                    className="min-h-16 w-full justify-start gap-2 text-left text-sm text-text-primary" onClick={() => setProductId(product.id)}>
                    <span className="min-w-0 flex-1 break-words leading-5">
                        {product.name}
                        {product.brand && !product.name.toLowerCase().includes(product.brand.toLowerCase()) &&
                            <span className="block text-xs font-medium text-text-secondary">{product.brand}</span>}
                    </span>
                    <span className="shrink-0 text-xs font-medium text-text-secondary">{unopened.get(product.id)} unopened</span>
                    <ChevronRight size={16} aria-hidden="true" className="shrink-0" />
                </Button>)}
            </div>
        </div>}
    </FormDialog>;
}
