'use client';
import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/atoms/Input';
import { Select } from '@/components/atoms/Select';
import type { InventoryData, InventoryProductInput, InventoryUnit, InventoryVariantInput } from '@/lib/types';
import { useInventoryAction, type InventorySave } from '@/lib/inventory/core/client';
import { InventoryErrorNotice } from './fields';

const newVariant = (): InventoryVariantInput => ({ id: crypto.randomUUID(), label: '', size: 1, pack_quantity: 1, sheets_per_item: null });
export function ProductForm({ data, productId, save, onSaved, onCancel, standalone = false }: {
    data: InventoryData; productId?: string; save: InventorySave; onSaved: (id: string) => void; onCancel?: () => void; standalone?: boolean;
}) {
    const original = data.products.find((product) => product.id === productId);
    const [product, setProduct] = useState<InventoryProductInput>(() => original
        ? { ...original, variants: data.variants.filter((variant) => variant.product_id === original.id) }
        : { id: crypto.randomUUID(), revision: 0, name: '', brand: null, category: data.categories.find((item) => !item.is_archived)?.name ?? '', subcategory: null, unit: 'ml', item_label: 'bottles', variants: [newVariant()] });
    const categoryId = useId();
    const subcategoryId = useId();
    const [addingCategory, setAddingCategory] = useState(false);
    const [addingSubcategory, setAddingSubcategory] = useState(false);
    const activeCategories = data.categories.filter((item) => !item.is_archived);
    const subcategories = [...new Set(data.subcategories.filter((item) => !item.is_archived
        && data.categories.find((categoryItem) => categoryItem.id === item.category_id)?.name.trim().toLowerCase() === product.category.trim().toLowerCase())
        .map((item) => item.name).concat(product.subcategory?.trim() ?? []))].sort((a, b) => a.localeCompare(b));
    const { busy, error, run } = useInventoryAction(save);
    const SizesHeading = standalone ? 'h2' : 'h3';
    const unitFixed = data.purchases.some((item) => item.product_id === product.id);
    const editVariant = (id: string, change: Partial<InventoryVariantInput>) => setProduct((current) => ({ ...current, variants: current.variants.map((variant) => variant.id === id ? { ...variant, ...change } : variant) }));
    return <form noValidate className="space-y-5" onSubmit={(event) => { event.preventDefault(); void run({ action: 'save_product', payload: product }, ({ id }) => onSaved(id)); }}>
        <InventoryErrorNotice error={error} />
        <fieldset disabled={busy} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Product name" value={product.name} maxLength={120} onValueChange={(name) => setProduct({ ...product, name })} required />
                <Input label="Brand" value={product.brand ?? ''} maxLength={120} onValueChange={(brand) => setProduct({ ...product, brand: brand || null })} />
                {addingCategory ? <div className="relative">
                    <Input id={categoryId} label="Category" autoFocus value={product.category} maxLength={60} className="pr-12"
                        onValueChange={(category) => { setProduct({ ...product, category, subcategory: null }); setAddingSubcategory(false); }} required />
                    <button type="button" aria-label="Choose existing category" title="Choose existing category"
                        className="absolute bottom-0 right-0 grid size-10 place-items-center rounded-md text-text-secondary hover:text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-border-strong"
                        onClick={() => { setProduct({ ...product, category: product.category.trim() }); setAddingCategory(false); requestAnimationFrame(() => document.getElementById(categoryId)?.blur()); }}><ChevronDown size={16} aria-hidden="true" /></button>
                </div> : <Select id={categoryId} label="Category" value={activeCategories.some((item) => item.name === product.category) ? product.category : ''}
                    options={[...activeCategories.map((item) => ({ value: item.name, label: item.name })), { value: '__new__', label: 'Add category' }]}
                    onChange={(value) => { if (value === '__new__') { setAddingCategory(true); } else { setAddingCategory(false); setProduct({ ...product, category: value, subcategory: null }); setAddingSubcategory(false); } }} required />}
                {addingSubcategory ? <div className="relative">
                    <Input id={subcategoryId} label="Subcategory" autoFocus value={product.subcategory ?? ''} maxLength={60} className="pr-12"
                        onValueChange={(subcategory) => setProduct({ ...product, subcategory: subcategory || null })} />
                    <button type="button" aria-label="Choose existing subcategory" title="Choose existing subcategory"
                        className="absolute bottom-0 right-0 grid size-10 place-items-center rounded-md text-text-secondary hover:text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-border-strong"
                        onClick={() => { setProduct({ ...product, subcategory: product.subcategory?.trim() || null }); setAddingSubcategory(false); requestAnimationFrame(() => document.getElementById(subcategoryId)?.focus()); }}><ChevronDown size={16} aria-hidden="true" /></button>
                </div> : <Select id={subcategoryId} label="Subcategory" value={product.subcategory ? `saved:${product.subcategory}` : ''}
                    options={[{ value: '', label: 'None' }, ...subcategories.map((value) => ({ value: `saved:${value}`, label: value })), { value: '__new__', label: 'Add subcategory' }]}
                    onChange={(value) => { setAddingSubcategory(value === '__new__'); setProduct({ ...product, subcategory: value === '__new__' || !value ? null : value.slice(6) }); }} />}
                <Select label="Tracking unit" value={product.unit} disabled={unitFixed} options={[{ value: 'ml', label: 'Volume (ml)' }, { value: 'g', label: 'Weight (g)' }, { value: 'count', label: 'Count (individual items)' }]}
                    onChange={(value) => setProduct({ ...product, unit: value as InventoryUnit, item_label: value === 'count' ? 'boxes' : value === 'g' ? 'jars' : 'bottles',
                        variants: product.variants.map((variant) => ({ ...variant, size: value === 'count' ? 1 : variant.size, sheets_per_item: null })) })} />
                <Input label="Item label" value={product.item_label} placeholder="bottles, jars, boxes" maxLength={30} onValueChange={(item_label) => setProduct({ ...product, item_label })} required />
            </div>
            <div className="flex items-center justify-between"><SizesHeading className="font-bold">Sizes and packs</SizesHeading><Button type="button" variant="secondary" disabled={product.variants.length >= 30} onClick={() => setProduct({ ...product, variants: [...product.variants, newVariant()] })}>Add variant</Button></div>
            {product.variants.map((variant, index) => <section key={variant.id} aria-label={`Variant ${index + 1}`} className="space-y-3 rounded-md border border-border-default bg-bg-subtle p-3">
                <Input label={`Variant ${index + 1} name`} value={variant.label} maxLength={120} placeholder={product.unit === 'count' ? '5-box pack' : '500 ml bottle'} onValueChange={(label) => editVariant(variant.id, { label })} required />
                <div className="grid gap-3 sm:grid-cols-2">
                    {product.unit !== 'count' && <Input label={`Size per item (${product.unit})`} type="number" min="0.001" step="0.001" value={variant.size || ''} onValueChange={(size) => editVariant(variant.id, { size: Number(size) })} />}
                    <Input label="Items per purchased pack" type="number" min="1" step="1" value={variant.pack_quantity || ''} onValueChange={(value) => editVariant(variant.id, { pack_quantity: Number(value) })} />
                    {product.unit === 'count' && <Input label="Sheets per item" type="number" min="1" step="1" value={variant.sheets_per_item ?? ''} onValueChange={(value) => editVariant(variant.id, { sheets_per_item: value ? Number(value) : null })} />}
                </div>
                {product.variants.length > 1 && !data.variants.some((existing) => existing.id === variant.id) && <Button type="button" variant="ghost" onClick={() => setProduct({ ...product, variants: product.variants.filter((item) => item.id !== variant.id) })}>Remove variant</Button>}
            </section>)}
        </fieldset>
        <div className="flex justify-end gap-2">{onCancel && <Button type="button" variant="secondary" disabled={busy} onClick={onCancel}>{standalone ? 'Cancel' : 'Back to cart'}</Button>}<Button type="submit" isLoading={busy}>{original ? 'Save product' : 'Create product'}</Button></div>
    </form>;
}
