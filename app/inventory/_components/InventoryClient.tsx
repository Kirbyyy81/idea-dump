'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { LayoutGrid, List, Package, Plus } from 'lucide-react';
import { AppShell } from '@/components/organisms/AppShell';
import { Button } from '@/components/atoms/Button';
import { DatePicker } from '@/components/atoms/DatePicker';
import { Input } from '@/components/atoms/Input';
import { Select } from '@/components/atoms/Select';
import { FormDialog } from '@/components/molecules/FormDialog';
import { Toast } from '@/components/molecules/Toast';
import type { InventoryData, InventoryMutation, InventoryReceipt, InventoryExpense, InventoryProduct } from '@/lib/types';
import { inventoryMutationOptions, inventoryRequest } from '@/lib/inventory/core/client';
import { inventoryReceipts, productStock, quantityText } from '@/lib/inventory/core/values';
import { normalizeDate } from '@/shared/date';
import { ProductForm } from './ProductForm';
import { DeleteProduct } from './DeleteProduct';
import { StockAction, type StockActionChoice } from './StockAction';
import { InventoryQuickAction } from './InventoryQuickAction';
import { EditPurchase } from './EditPurchase';
import { DeletePurchase } from './ManagePurchase';
import { FinanceLink } from './FinanceLink';
import { PriceCheck } from './PriceCheck';
import { UnitPrice } from './UnitPrice';
import { ActionMenu } from '@/components/molecules/ActionMenu';
import { StockSummary } from './StockSummary';
import { PurchaseHistory, UsageHistory } from './InventoryHistory';
import { panelClass } from './fields';

type Dialog = { type: 'product'; id: string } | { type: 'detail'; id: string }
    | { type: 'delete_product'; product: InventoryProduct }
    | { type: 'delete_purchase'; purchase: InventoryReceipt }
    | { type: 'stock'; choice: StockActionChoice } | { type: 'finance' | 'edit_purchase'; purchase: InventoryReceipt; expense?: InventoryExpense };
type ShelfLayout = 'shelf' | 'table';
const inventorySaveMessages: Partial<Record<InventoryMutation['action'], string>> = {
    delete_product: 'Product deleted.',
    delete_purchase: 'Purchase deleted.',
    merge_purchases: 'Purchases merged.',
};
const LAYOUT_KEY = 'inventory-shelf-layout';
function initialLayout(): ShelfLayout {
    if (typeof window === 'undefined') return 'shelf';
    return window.localStorage.getItem(LAYOUT_KEY) === 'table' ? 'table' : 'shelf';
}
function LayoutToggle({ layout, onChange }: { layout: ShelfLayout; onChange: (layout: ShelfLayout) => void }) {
    const option = (value: ShelfLayout, label: string, Icon: typeof List) => (
        <button type="button" key={value} aria-pressed={layout === value} aria-label={`${label} view`} onClick={() => onChange(value)}
            className={`grid size-9 place-items-center rounded-md transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-border-strong ${layout === value ? 'bg-bg-surface text-text-primary shadow-subtle' : 'text-text-secondary hover:text-text-primary'}`}>
            <Icon size={16} aria-hidden="true" /><span className="sr-only">{label} view</span>
        </button>
    );
    return <div role="group" aria-label="Shelf layout" className="flex items-center gap-1 rounded-lg border border-border-default bg-bg-subtle p-1">
        {option('shelf', 'Shelf', LayoutGrid)}{option('table', 'Table', List)}
    </div>;
}
function ShelfCard({ product, data, onOpen, onAddStock, onStartUsing, onEdit, onDelete }: {
    product: InventoryProduct; data: InventoryData; onOpen: () => void; onAddStock: () => void;
    onStartUsing: () => void; onEdit: () => void; onDelete: () => void;
}) {
    const stock = productStock(data, product.id);
    return <div className={`${panelClass} flex min-w-44 flex-1 basis-44 flex-col gap-2`}>
        <button type="button" onClick={onOpen} className="break-words text-left font-bold underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-border-strong">{product.name}</button>
        {product.brand && <p className="text-xs text-text-secondary">{product.brand}</p>}
        <StockSummary data={data} product={product} onOpen={onOpen} />
        <UnitPrice data={data} product={product} />
        <p className="text-sm text-text-secondary">{stock.estimate.days === null ? 'No estimate yet' : stock.estimate.days}</p>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={onAddStock}>Add stock</Button>
            <Button type="button" variant="ghost" disabled={!stock.units} onClick={onStartUsing}>Start using</Button>
            <ActionMenu portal label={`${product.name} actions`} items={[
                { label: 'Edit product', onSelect: onEdit },
                { label: 'Delete product', onSelect: onDelete },
            ]} />
        </div>
    </div>;
}
export function InventoryClient({ initialData, canLinkFinance, view: requestedView = 'shelf' }: {
    initialData: InventoryData; canLinkFinance: boolean; view?: 'shelf' | 'purchases' | 'usage' | 'price-check' | 'quick-action';
}) {
    const quickAction = requestedView === 'quick-action';
    const view = quickAction ? 'shelf' : requestedView;
    const [data, setData] = useState(initialData);
    const addProductRef = useRef<HTMLAnchorElement>(null);
    const router = useRouter();
    const searchParams = useSearchParams();
    const productId = quickAction ? undefined : searchParams.get('product') || undefined;
    const purchaseDate = view === 'purchases' ? normalizeDate(searchParams.get('date')) ?? '' : '';
    const selectedProduct = data.products.find((product) => product.id === productId);
    const [search, setSearch] = useState(''); const [category, setCategory] = useState(''); const [subcategory, setSubcategory] = useState('');
    const [purchaseSearch, setPurchaseSearch] = useState('');
    const [dialog, setDialog] = useState<Dialog | null>(() => view === 'shelf' && productId ? { type: 'detail', id: productId } : null);
    const [layout, setLayout] = useState<ShelfLayout>(initialLayout);
    useEffect(() => {
        if (view === 'shelf') setDialog(productId ? { type: 'detail', id: productId } : null);
    }, [productId, view]);
    const openDetail = (id: string) => {
        setDialog({ type: 'detail', id });
        router.push(`/inventory?product=${encodeURIComponent(id)}`, { scroll: false });
    };
    const [notice, setNotice] = useState<{ id: string; message: string; variant: 'success' | 'error' } | null>(null);
    const activeCategories = useMemo(() => data.categories.filter((item) => !item.is_archived), [data.categories]);
    const activeSubcategories = useMemo(() => data.subcategories.filter((item) => !item.is_archived), [data.subcategories]);
    const subcategories = useMemo(() => activeSubcategories.filter((item) => {
        const parent = data.categories.find((categoryItem) => categoryItem.id === item.category_id);
        return parent && parent.name.toLowerCase() === category.trim().toLowerCase();
    }).map((item) => item.name), [activeSubcategories, data.categories, category]);
    const products = data.products.filter((product) => (!category || product.category.trim().toLowerCase() === category.trim().toLowerCase()) && (!subcategory || product.subcategory === subcategory) && `${product.name} ${product.brand ?? ''}`.toLowerCase().includes(search.toLowerCase()));
    const grouped = useMemo(() => {
        const groups = new Map<string, InventoryProduct[]>();
        for (const product of products) {
            const key = product.category.trim() || 'Uncategorised';
            groups.set(key, [...(groups.get(key) ?? []), product]);
        }
        return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
    }, [products]);
    const detail = dialog?.type === 'detail' ? data.products.find((product) => product.id === dialog.id) : null;
    async function save(mutation: InventoryMutation) {
        setNotice(null);
        const result = await inventoryRequest<{ id: string }>('/api/inventory', inventoryMutationOptions(mutation));
        if (mutation.action === 'delete_product') {
            setData(current => {
                const removedItems = new Set(current.purchases.filter(item => item.product_id === mutation.payload.id).map(item => item.id));
                return {
                    products: current.products.filter(product => product.id !== mutation.payload.id),
                    variants: current.variants.filter(variant => variant.product_id !== mutation.payload.id),
                    purchases: current.purchases.filter(item => !removedItems.has(item.id)),
                    usages: current.usages.filter(usage => !removedItems.has(usage.purchase_id)),
                    categories: current.categories,
                    subcategories: current.subcategories,
                };
            });
        }
        if (mutation.action === 'delete_purchase') {
            setData(current => ({ ...current, purchases: current.purchases.filter(item => item.receipt_id !== mutation.payload.receipt_id) }));
        }
        try {
            const refreshed = await inventoryRequest<InventoryData>('/api/inventory');
            setData(refreshed);
            if (mutation.action === 'merge_purchases') {
                const purchase = inventoryReceipts(refreshed).find((receipt) => receipt.id === result.id);
                setDialog(purchase ? { type: 'edit_purchase', purchase } : null);
            }
            // Deletion is a destructive action, so its confirmation toast uses
            // the warning (error) styling instead of the success styling.
            const message = inventorySaveMessages[mutation.action] ?? 'Changes saved.';
            setNotice({ id: crypto.randomUUID(), variant: mutation.action === 'delete_product' ? 'error' : 'success', message });
        } catch {
            if (mutation.action === 'merge_purchases') setDialog(null);
            setNotice({ id: crypto.randomUUID(), variant: 'error', message: `${mutation.action === 'delete_product' || mutation.action === 'delete_purchase' ? 'Deleted' : 'Saved'} successfully, but the latest stock could not load. Reload the page before making another change.` });
        }
        return result;
    }
    const close = () => {
        setDialog(null);
        if (view === 'shelf' && productId) router.replace('/inventory', { scroll: false });
    };
    const action = (choice: StockActionChoice) => setDialog({ type: 'stock', choice });
    const link = (purchase: InventoryReceipt) => setDialog({ type: 'finance', purchase });
    const addStockHref = (product?: string) => {
        const params = new URLSearchParams();
        const path = view === 'shelf' ? '/inventory' : `/inventory/${view}`;
        const query = searchParams.toString();
        if (path !== '/inventory' || query) params.set('returnTo', `${path}${query ? `?${query}` : ''}`);
        if (product) params.set('product', product);
        return params.size ? `/inventory/add-stock?${params}` : '/inventory/add-stock';
    };
    const updateHistoryFilter = (name: 'product' | 'date', value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        if (value) params.set(name, value);
        else params.delete(name);
        const query = params.toString();
        router.replace(`/inventory/${view}${query ? `?${query}` : ''}`, { scroll: false });
    };
    return <AppShell pageTitle={view === 'shelf' ? 'Inventory' : view === 'purchases' ? 'Purchases' : view === 'usage' ? 'Usage history' : 'Price checker'} contentClassName="p-4 md:p-6" headerClassName="flex-row items-center justify-between gap-3" headerAction={view !== 'price-check' ? <Link href={addStockHref()} className="btn-primary whitespace-nowrap"><Plus size={16} aria-hidden="true" className="mr-2" />Add stock</Link> : undefined}>
        <div className="space-y-5">
            {view === 'shelf' && <>
                <div className="flex flex-wrap items-end gap-3"><Input label="Search products" value={search} onValueChange={setSearch} containerClassName="min-w-0 flex-1 basis-52" />
                    <Select label="Category" value={category} onChange={(value) => { setCategory(value); setSubcategory(''); }} options={[{ value: '', label: 'All categories' }, ...activeCategories.map((item) => ({ value: item.name, label: item.name }))]} className="w-full sm:w-48" />
                    <Select label="Subcategory" value={subcategory} onChange={setSubcategory} disabled={!category} options={[{ value: '', label: 'All subcategories' }, ...subcategories.map((value) => ({ value, label: value }))]} className="w-full sm:w-48" />
                    <Link ref={addProductRef} className="btn-secondary" href="/inventory/add-product">Add product</Link>
                    <LayoutToggle layout={layout} onChange={(next) => { setLayout(next); window.localStorage.setItem(LAYOUT_KEY, next); }} /></div>
                {!products.length && <div className={`${panelClass} flex flex-col items-center gap-3 py-12`}><Package size={30} aria-hidden="true" /><h2 className="text-lg font-bold">{data.products.length ? 'No matching products' : 'Your shelf is ready'}</h2>
                    {!data.products.length && <Link className="btn-primary" href="/inventory/add-product">Create your first product</Link>}</div>}
                {products.length > 0 && layout === 'shelf' && <div role="region" aria-label="Inventory shelf" className="space-y-6">
                    {grouped.map(([categoryName, groupProducts]) => <section key={categoryName} aria-label={`${categoryName} shelf`} className="space-y-3">
                        <h2 className="text-base font-bold">{categoryName}</h2>
                        <div className="flex flex-wrap gap-3">{groupProducts.map((product) => <ShelfCard key={product.id} product={product} data={data} onOpen={() => setDialog({ type: 'detail', id: product.id })} onAddStock={() => router.push(addStockHref(product.id))} onStartUsing={() => action({ action: 'start', productId: product.id })} onEdit={() => setDialog({ type: 'product', id: product.id })} onDelete={() => setDialog({ type: 'delete_product', product })} />)}</div>
                    </section>)}
                </div>}
                {products.length > 0 && layout === 'table' && <div role="region" aria-label="Inventory table" tabIndex={0} className="relative overflow-x-auto rounded-lg border border-border-default bg-bg-surface"> {/* NOSONAR - scroll region requires keyboard focus */}
                    <table className="w-full min-w-[46rem] table-fixed text-left text-sm">
                        <colgroup><col className="w-40 sm:w-56" /><col className="w-28 sm:w-36" /><col className="w-28" /><col className="w-40" /><col className="w-32" /><col className="w-16" /></colgroup>
                        <thead className="border-b border-border-default bg-bg-subtle"><tr>{['Product', 'Brand', 'Stock', 'Unit price', 'Stock lasts (approx.)', 'Actions'].map((label) => <th key={label} scope="col" className="px-3 py-3 font-semibold">{label === 'Actions' ? <span className="sr-only">Actions</span> : label}</th>)}</tr></thead>
                        <tbody className="divide-y divide-border-default">{products.map((product) => {
                            const stock = productStock(data, product.id);
                            return <tr key={product.id} aria-label={product.name} className="align-top">
                                <th scope="row" className="px-3 py-4 font-normal"><button type="button" onClick={() => openDetail(product.id)} className="break-words text-left font-bold underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-border-strong">{product.name}</button><p className="mt-1 text-xs text-text-secondary">{[product.brand, product.category, product.subcategory].filter(Boolean).join(' · ')}</p></th>
                                <td className="px-3 py-4 text-text-secondary">{product.brand ?? ''}</td>
                                <td className="px-3 py-4"><StockSummary data={data} product={product} onOpen={() => openDetail(product.id)} /></td>
                                <td className="px-3 py-4"><UnitPrice data={data} product={product} /></td>
                                <td className="px-3 py-4 text-text-secondary" aria-label={stock.estimate.days === null ? 'No estimate yet' : undefined}>
                                    {stock.estimate.days ?? '-'}
                                </td>
                                <td className="px-2 py-3"><ActionMenu portal label={`${product.name} actions`} items={[
                                    { label: 'Add stock', onSelect: () => router.push(addStockHref(product.id)) },
                                    { label: 'Start using', disabled: !stock.units, onSelect: () => action({ action: 'start', productId: product.id }) },
                                    { label: 'Edit product', onSelect: () => setDialog({ type: 'product', id: product.id }) },
                                    { label: 'Delete product', onSelect: () => setDialog({ type: 'delete_product', product }) },
                                ]} /></td>
                            </tr>;
                        })}</tbody>
                    </table>
                </div>}
            </>}
            {(view === 'purchases' || view === 'usage') && <div className="flex flex-wrap items-end gap-3">
                {view === 'purchases' && <Input label="Search purchases" placeholder="Title, item, store or order reference" value={purchaseSearch}
                    onValueChange={setPurchaseSearch} containerClassName="w-full min-w-0 sm:flex-1 sm:basis-64" />}
                <Select label="Product" value={productId ?? ''} options={[{ value: '', label: 'All products' }, ...data.products.map((product) => ({ value: product.id, label: product.name }))]}
                    onChange={(id) => updateHistoryFilter('product', id)} className="w-full sm:w-72" />
                {view === 'purchases' && <DatePicker label="Purchase date" ariaLabel="Purchase date" placeholder="All dates"
                    clearable value={purchaseDate} onChange={(date) => updateHistoryFilter('date', date)} className="w-full sm:w-56" />}
                {selectedProduct && <Link className="btn-secondary" href={`/inventory?product=${encodeURIComponent(selectedProduct.id)}`}>Back to product</Link>}
                {productId && !selectedProduct && <p className="text-sm text-text-secondary">Product unavailable. Choose another product to view its history.</p>}
            </div>}
            {view === 'price-check' && <PriceCheck key={productId ?? 'manual'} data={data} initialProductId={productId} />}
            {view === 'purchases' && <PurchaseHistory data={data} productId={productId} purchaseDate={purchaseDate} search={purchaseSearch} canLinkFinance={canLinkFinance} onLink={link}
                onEdit={(purchase) => setDialog({ type: 'edit_purchase', purchase })}
                onDelete={(purchase) => setDialog({ type: 'delete_purchase', purchase })} />}
            {view === 'usage' && <UsageHistory data={data} productId={productId} onAction={action} />}
        </div>
        {quickAction && <InventoryQuickAction data={data} />}
        {dialog?.type === 'product' && <FormDialog title="Edit product" onClose={close}><ProductForm key={dialog.id} productId={dialog.id} data={data} save={save} onSaved={close} /></FormDialog>}
        {dialog?.type === 'delete_product' && <DeleteProduct product={dialog.product} save={save} onClose={close} onDeleted={() => {
            close(); requestAnimationFrame(() => addProductRef.current?.focus());
        }} />}
        {dialog?.type === 'stock' && <StockAction choice={dialog.choice} data={data} save={save} onClose={close} />}
        {dialog?.type === 'edit_purchase' && <EditPurchase key={`${dialog.purchase.id}:${dialog.purchase.revision}`}
            purchase={dialog.purchase} expense={dialog.expense} data={data} save={save} onClose={close} canLinkFinance={canLinkFinance} />}
        {dialog?.type === 'delete_purchase' && <DeletePurchase purchase={dialog.purchase} data={data} save={save} onClose={close} />}
        {dialog?.type === 'finance' && <FinanceLink purchase={dialog.purchase} save={save} onClose={close} onSelect={(expense) => setDialog({ type: 'edit_purchase', purchase: dialog.purchase, expense })} />}
        {detail && <FormDialog title={detail.name} onClose={close}><div className="space-y-6">
            <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => setDialog({ type: 'product', id: detail.id })}>Edit product</Button><Link href={addStockHref(detail.id)} className="btn-primary">Add stock</Link></div>
            <div className="flex flex-wrap gap-2">
                <Link className="btn-secondary" href={`/inventory/purchases?product=${encodeURIComponent(detail.id)}`}>Purchase history</Link>
                <Link className="btn-secondary" href={`/inventory/usage?product=${encodeURIComponent(detail.id)}`}>Usage history</Link>
                <Link className="btn-secondary" href={`/inventory/price-check?product=${encodeURIComponent(detail.id)}`}>Price checker</Link>
            </div>
            <section className="space-y-2"><h3 className="font-bold">Stock breakdown</h3>{data.purchases.filter((item) => item.product_id === detail.id).map((item) => <div key={item.id} className="rounded-md border border-border-default p-3 text-sm"><p className="font-semibold">{item.snapshot.variant_label} · {quantityText(item.snapshot.size, detail.unit === 'count' ? 'item' : item.snapshot.unit)} each</p><p>{item.unopened_units} unopened · {data.usages.filter((usage) => usage.purchase_id === item.id && usage.status === 'in_use').length} in use</p><p className="text-text-secondary">Purchased {item.purchased_on ?? 'on an unknown date'}</p></div>)}
                {!data.purchases.some((item) => item.product_id === detail.id) && <p className="text-sm text-text-secondary">No stock received yet.</p>}</section>
            <section className="space-y-2"><h3 className="font-bold">Usage estimate</h3><p className="text-sm">{productStock(data, detail.id).estimate.days === null ? 'No usage estimate yet' : `Approximately ${productStock(data, detail.id).estimate.days} days of unopened stock`}</p>
                {productStock(data, detail.id).estimate.basis.map((basis) => <p key={basis} className="text-xs text-text-secondary">{basis}</p>)}<p className="text-xs text-text-secondary">Uses all comparable completed usage. Overlapping days count once; gaps between recorded usage periods are excluded. In-use quantities are excluded.</p></section>
        </div></FormDialog>}
        {notice && <Toast key={notice.id} message={notice.message} variant={notice.variant} onDismiss={() => setNotice(null)} />}
    </AppShell>;
}
