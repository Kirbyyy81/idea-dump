'use client';
import { useId, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/atoms/Input';
import { Select } from '@/components/atoms/Select';
import type { InventoryData, InventoryOrderDetails, InventoryReceiptLine } from '@/lib/types';
import { useInventoryAction, type InventorySave } from '@/lib/inventory/core/client';
import { findRecentVariantPurchase, inventoryDateLabel, inventoryToday, lineTotal, money, quantityText, variantLabel } from '@/lib/inventory/core/values';
import { InventoryDate, InventoryErrorNotice } from './fields';
import { ProductForm } from './ProductForm';
import { PurchaseOrderFields } from './PurchaseOrderFields';

interface CartLine extends InventoryReceiptLine { key: string; }
export function ReceiveCart({ data, save, onCancel, onSaved, initialProductId }: {
    data: InventoryData;
    save: InventorySave;
    onCancel: () => void;
    onSaved: () => void;
    initialProductId?: string;
}) {
    const [kind, setKind] = useState<'purchase' | 'existing'>('purchase');
    const [purchasedOn, setPurchasedOn] = useState(inventoryToday());
    const [order, setOrder] = useState<InventoryOrderDetails>({});
    const [productId, setProductId] = useState(initialProductId ?? '');
    const [variantId, setVariantId] = useState('');
    const [lines, setLines] = useState<CartLine[]>([]);
    const [createProduct, setCreateProduct] = useState(false);
    const [editingProduct, setEditingProduct] = useState<string | undefined>();
    const productControlId = useId();
    const { busy, error, run } = useInventoryAction(save);
    const variants = data.variants.filter((variant) => variant.product_id === productId);
    const selectedVariant = variants.find((variant) => variant.id === variantId) ?? variants[0];
    const selectedProduct = data.products.find((product) => product.id === productId);
    const recentPurchase = kind === 'purchase' && selectedVariant
        ? findRecentVariantPurchase(data.purchases, selectedVariant.id, purchasedOn)
        : undefined;
    const alreadyInCart = selectedVariant && lines.some((line) => line.variant_id === selectedVariant.id);
    const changeLine = (key: string, change: Partial<CartLine>) => setLines((current) => current.map((line) => line.key === key ? { ...line, ...change } : line));
    const total = lines.reduce((sum, line) => sum + (lineTotal(line.price, line.price_mode, line.quantity) ?? 0), 0);
    const returnToCart = (id?: string) => {
        if (id) { setProductId(id); setVariantId(''); }
        setCreateProduct(false);
        requestAnimationFrame(() => document.getElementById(productControlId)?.focus());
    };

    if (createProduct) return <div className="space-y-4">
        <h2 className="text-lg font-bold" tabIndex={-1} ref={(heading) => { heading?.focus(); }}>
            {editingProduct ? 'Edit product' : 'Add product'}
        </h2>
        <ProductForm data={data} productId={editingProduct} save={save} onSaved={returnToCart} onCancel={() => returnToCart()} />
    </div>;

    return <form noValidate className="space-y-5" onSubmit={(event) => { event.preventDefault(); void run({ action: 'receive', payload: { kind, purchased_on: purchasedOn || null, lines: lines.map(({ key: _key, ...line }) => line), ...order } }, onSaved); }}>
        <InventoryErrorNotice error={error} />
        <fieldset disabled={busy} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2"><Select label="Stock source" value={kind} options={[{ value: 'purchase', label: 'New purchase' }, { value: 'existing', label: 'Existing stock' }]} onChange={(value) => {
                setKind(value as typeof kind); if (value === 'purchase') { setPurchasedOn(purchasedOn || inventoryToday()); setLines(lines.map((line) => ({ ...line, in_use_quantity: 0, started_on: null }))); }
            }} /><InventoryDate label="Purchase date" value={purchasedOn} onChange={setPurchasedOn} optional={kind === 'existing'} /></div>
            <PurchaseOrderFields details={order} onChange={setOrder} isBundle={lines.length > 1} />
            <div className="space-y-3 rounded-md border border-border-default bg-bg-subtle p-3">
                <Select id={productControlId} label="Product" value={productId} options={data.products.map((product) => ({ value: product.id, label: product.name }))} onChange={(value) => { setProductId(value); setVariantId(''); }} placeholder="Select a product" />
                {selectedProduct && <Select label="Size or pack" value={selectedVariant?.id ?? ''} options={variants.map((variant) => ({ value: variant.id, label: variantLabel(variant, selectedProduct.unit) }))} onChange={setVariantId} />}
                {(alreadyInCart || recentPurchase) && <div role="status" className="space-y-1 rounded-md bg-warning-bg px-3 py-2 text-sm text-text-primary">
                    {alreadyInCart && <p>This size or pack is already in the cart.</p>}
                    {recentPurchase && <p>
                        Recently received on {inventoryDateLabel(recentPurchase.purchased_on)} · {recentPurchase.purchased_quantity} purchased
                        {' · '}{recentPurchase.total_paid === null ? 'Price unknown' : `${money(recentPurchase.total_paid)} total`}
                    </p>}
                </div>}
                <div className="flex flex-wrap gap-2"><Button type="button" disabled={!selectedVariant || lines.length >= 50} onClick={() => {
                    if (!selectedVariant || !selectedProduct) return;
                    setLines([...lines, { key: crypto.randomUUID(), variant_id: selectedVariant.id, product_revision: selectedProduct.revision, quantity: 1, price_mode: 'unit', price: null, in_use_quantity: 0, started_on: null }]);
                }}>Add to cart</Button><Button type="button" variant="secondary" onClick={() => { setEditingProduct(undefined); setCreateProduct(true); }}>New product</Button>
                    {selectedProduct && <Button type="button" variant="ghost" onClick={() => { setEditingProduct(selectedProduct.id); setCreateProduct(true); }}>Edit sizes</Button>}</div>
            </div>
            {!lines.length && <p className="py-4 text-center text-text-muted">Your receiving cart is empty.</p>}
            {lines.map((line, index) => {
                const variant = data.variants.find((item) => item.id === line.variant_id)!;
                const product = data.products.find((item) => item.id === variant.product_id)!;
                const stale = line.product_revision !== product.revision;
                const units = line.quantity * variant.pack_quantity;
                const amount = lineTotal(line.price, line.price_mode, line.quantity);
                return <section key={line.key} aria-label={`Cart item ${index + 1}`} className="space-y-3 rounded-md border border-border-default p-3">
                    <div className="flex items-start justify-between gap-2"><div><h2 className="font-bold">{product.name}</h2><p className="text-sm text-text-secondary">{variantLabel(variant, product.unit)}</p></div><Button type="button" variant="ghost" aria-label={`Remove cart item ${index + 1}`} onClick={() => setLines(lines.filter((item) => item.key !== line.key))}>Remove</Button></div>
                    {stale && <div role="alert" className="text-sm text-error">The product changed. Check its size and pack quantity, then <Button type="button" variant="secondary" onClick={() => changeLine(line.key, { product_revision: product.revision })}>Use updated product</Button></div>}
                    <Input label="Quantity purchased" type="number" min="1" step="1" value={line.quantity || ''} onValueChange={(value) => changeLine(line.key, { quantity: Number(value) })} />
                    <fieldset className="min-w-0 space-y-2">
                        <legend className="text-sm text-text-secondary">Price (RM)</legend>
                        <div className="grid grid-cols-2 gap-2">
                            <Input aria-label="Price (RM)" className="min-w-0" type="number" min="0" step="0.01" value={line.price ?? ''} onValueChange={(value) => changeLine(line.key, { price: value === '' ? null : Number(value) })} />
                            <Select ariaLabel="Price basis" value={line.price_mode} options={[{ value: 'unit', label: variant.pack_quantity > 1 ? 'Per pack' : 'Per item' }, { value: 'total', label: 'Total' }]} onChange={(value) => changeLine(line.key, { price_mode: value as 'unit' | 'total' })} />
                        </div>
                    </fieldset>
                    {kind === 'existing' && <div className="grid gap-3 sm:grid-cols-2"><Input label="Items already in use" type="number" min="0" step="1" value={line.in_use_quantity} onValueChange={(value) => changeLine(line.key, { in_use_quantity: Number(value), started_on: Number(value) ? line.started_on : null })} />
                        {line.in_use_quantity > 0 && <InventoryDate label="Usage start date" value={line.started_on ?? ''} optional onChange={(value) => changeLine(line.key, { started_on: value || null })} />}</div>}
                    <p className="text-sm text-text-secondary">Adds {quantityText((units - line.in_use_quantity) * variant.size, product.unit === 'count' ? product.item_label : product.unit)} unopened{line.in_use_quantity ? ` · ${line.in_use_quantity} in use` : ''} · {amount === null ? 'Price unknown' : money(amount)}</p>
                </section>;
            })}
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-default pt-4">
            <p className="font-bold">{lines.some((line) => line.price === null) ? 'Known total' : 'Total'}: {money(total)}</p>
            <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
                <Button type="submit" isLoading={busy} disabled={!lines.length || lines.some((line) => data.products.find((product) => product.id === data.variants.find((variant) => variant.id === line.variant_id)?.product_id)?.revision !== line.product_revision)}>Add to shelf</Button>
            </div>
        </div>
    </form>;
}
