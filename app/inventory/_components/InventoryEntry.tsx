'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/organisms/AppShell';
import { useAlert } from '@/lib/contexts/AlertContext';
import { inventoryMutationOptions, inventoryRequest, type InventorySave } from '@/lib/inventory/core/client';
import type { InventoryData } from '@/lib/types';
import { InventoryErrorNotice, panelClass } from './fields';
import { ProductForm } from './ProductForm';
import { ReceiveCart } from './ReceiveCart';

const returnPaths = ['/inventory', '/inventory/purchases', '/inventory/usage'];

export function InventoryEntry({ initialData, mode }: { initialData: InventoryData; mode: 'add-stock' | 'add-product' }) {
    const [data, setData] = useState(initialData);
    const [refreshError, setRefreshError] = useState('');
    const [saved, setSaved] = useState(false);
    const router = useRouter();
    const params = useSearchParams();
    const { showSuccessToast } = useAlert();
    const addingStock = mode === 'add-stock';
    const title = addingStock ? 'Add stock' : 'Add product';
    const destination = params.get('returnTo') ?? '';
    const returnHref = returnPaths.includes(destination.split('?')[0]) ? destination : '/inventory';
    const requestedProductId = params.get('product');
    const productId = data.products.find(product => product.id === requestedProductId)?.id;

    const save: InventorySave = async mutation => {
        setRefreshError('');
        const result = await inventoryRequest<{ id: string }>('/api/inventory', inventoryMutationOptions(mutation));
        if (addingStock && mutation.action === 'save_product') {
            try {
                setData(await inventoryRequest<InventoryData>('/api/inventory'));
                showSuccessToast('Changes saved.');
            } catch {
                setRefreshError('Product saved, but the latest catalogue could not load. Reload the page before making another change.');
            }
        }
        return result;
    };
    const cancel = () => router.replace(returnHref);
    const finish = () => {
        setSaved(true);
        showSuccessToast(addingStock ? 'Stock added to your shelf.' : 'Product created.');
        router.replace(returnHref);
        router.refresh();
    };

    return <AppShell pageTitle={title} contentClassName="p-5 md:p-8" isLoading={saved}>
        <div className={`mx-auto max-w-2xl ${panelClass}`}>
            <InventoryErrorNotice error={refreshError} />
            {addingStock ? <ReceiveCart data={data} initialProductId={productId} save={save} onCancel={cancel} onSaved={finish} />
                : <ProductForm data={data} save={save} onCancel={cancel} onSaved={finish} standalone />}
        </div>
    </AppShell>;
}
