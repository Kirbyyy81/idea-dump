'use client';

import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/atoms/Button';
import { FieldShell } from '@/components/atoms/FieldShell';
import { Input } from '@/components/atoms/Input';
import { Select } from '@/components/atoms/Select';
import { SelectMenu } from '@/components/atoms/SelectMenu';
import { SelectOptionButton } from '@/components/atoms/SelectOptionButton';
import { SelectTrigger } from '@/components/atoms/SelectTrigger';
import type { InventoryData, InventoryProduct, InventoryUnit, InventoryVariant } from '@/lib/types';
import { checkedUnitPrice, offerAmount } from '@/lib/inventory/core/price-check';
import { comparePrice, money, quantityText, variantLabel } from '@/lib/inventory/core/values';

function ProductPicker({ products, selection, onSelect }: {
    products: InventoryProduct[];
    selection: string | undefined;
    onSelect: (id: string) => void;
}) {
    const id = useId();
    const trigger = useRef<HTMLButtonElement>(null);
    const search = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(selection === undefined);
    const [query, setQuery] = useState('');
    const product = products.find(item => item.id === selection);
    const term = query.trim().toLowerCase();
    const matches = term ? products.filter(item =>
        [item.name, item.brand].some(value => value?.toLowerCase().includes(term))
    ) : products;

    function close() {
        setOpen(false);
        setQuery('');
        requestAnimationFrame(() => trigger.current?.focus());
    }

    function choose(value: string) {
        onSelect(value);
        close();
    }

    return <div className="space-y-2" onKeyDown={event => {
        if (open && event.key === 'Escape' && selection !== undefined) close();
    }}>
        {selection !== undefined && <FieldShell id={id} label="Product">
            {() => <div className="relative">
                <SelectTrigger ref={trigger} id={id} open={open} aria-expanded={open} aria-controls={open ? id + '-choices' : undefined}
                    onClick={() => {
                        if (open) return close();
                        setOpen(true);
                        requestAnimationFrame(() => search.current?.focus());
                    }}>
                    <span className="truncate">{product?.name ?? 'Without a saved product'}</span>
                </SelectTrigger>
            </div>}
        </FieldShell>}
        {open && <div id={id + '-choices'} className="space-y-2">
            <Input ref={search} label="Search products" placeholder="Product name or brand" type="search"
                value={query} onValueChange={setQuery}
                onKeyDown={event => {
                    if (event.key === 'Enter' && matches.length === 1) choose(matches[0].id);
                }} />
            <SelectMenu className="static max-h-56 shadow-none" role="group" aria-label="Matching products">
                {matches.map(item => <SelectOptionButton key={item.id} selected={selection === item.id}
                    onClick={() => choose(item.id)}>
                    <span className="break-words">{item.name}</span>
                </SelectOptionButton>)}
                {!matches.length && <p className="px-3 py-2 text-text-secondary">No matching products.</p>}
            </SelectMenu>
            <Button variant="secondary" onClick={() => choose('')}>Check without a saved product</Button>
        </div>}
    </div>;
}

export function PriceCheck({ data, initialProductId }: { data: InventoryData; initialProductId?: string }) {
    const original = data.products.find(item => item.id === initialProductId);
    const [selection, setSelection] = useState(original?.id ?? (data.products.length ? undefined : ''));
    const product = data.products.find(item => item.id === selection);
    const variants = data.variants.filter(variant => variant.product_id === product?.id);

    return <section className="max-w-2xl space-y-5">
        {original && <Link className="btn-secondary" href={`/inventory?product=${encodeURIComponent(original.id)}`}>Back to product</Link>}
        {data.products.length > 0 && <ProductPicker products={data.products} selection={selection} onSelect={setSelection} />}
        {selection !== undefined && <Offer key={selection} product={product} variants={variants} data={data} />}
    </section>;
}

function Offer({ product, variants, data }: {
    product?: InventoryProduct;
    variants: InventoryVariant[];
    data: InventoryData;
}) {
    const [lines, setLines] = useState(() => variants.slice(0, 1).map(variant => ({ key: 'first', variant, quantity: '1' })));
    const rowId = useId();
    const [freeAmount, setFreeAmount] = useState<string | null>(null);
    const [freeTouched, setFreeTouched] = useState(false);
    const [manual, setManual] = useState(!variants.length);
    const [manualTotal, setManualTotal] = useState('');
    const [manualUnit, setManualUnit] = useState<InventoryUnit>('ml');
    const [price, setPrice] = useState('');
    const [priceTouched, setPriceTouched] = useState(false);
    const [totalTouched, setTotalTouched] = useState(false);
    const unit = product?.unit ?? manualUnit;
    const amount = offerAmount(lines, freeAmount, unit);
    const total = manual ? manualTotal : String(amount.total ?? '');
    const checked = checkedUnitPrice(price, total, unit);
    const selectedIds = new Set(lines.map(line => line.variant.id));
    const unused = variants.filter(variant => !selectedIds.has(variant.id));
    const totalLabel = unit === 'count' ? 'Total items' : unit === 'ml' ? 'Total volume (ml)' : 'Total weight (g)';
    const activeVariants = manual ? variants : lines.map(line => line.variant);
    const sheets = activeVariants[0]?.sheets_per_item ?? null;
    const mixed = unit === 'count' && activeVariants.some(variant => variant.sheets_per_item !== sheets);
    const quantityUnit = unit === 'count' ? product?.item_label ?? 'items' : unit;

    function addVariant() {
        const key = crypto.randomUUID();
        setLines([...lines, { key, variant: unused[0], quantity: '1' }]);
        requestAnimationFrame(() => document.getElementById(rowId + key)?.focus());
    }

    return <div className="space-y-4">
        {variants.length > 0 && <div role="group" aria-label="How to enter the amount"
            className="grid grid-cols-2 gap-1 rounded-lg bg-bg-subtle p-1">
            <Button className="rounded-md px-2" variant={manual ? 'ghost' : 'primary'} aria-pressed={!manual}
                onClick={() => setManual(false)}>Saved variants</Button>
            <Button className="rounded-md px-2" variant={manual ? 'primary' : 'ghost'} aria-pressed={manual}
                onClick={() => setManual(true)}>Enter total amount</Button>
        </div>}

        {manual ? <div className={product ? '' : 'grid gap-3 sm:grid-cols-2'}>
            {!product && <Select label="Unit" value={manualUnit} onChange={value => {
                setManualUnit(value as InventoryUnit);
                setManualTotal('');
                setTotalTouched(false);
            }} options={[
                { value: 'ml', label: 'Millilitres (ml)' },
                { value: 'g', label: 'Grams (g)' },
                { value: 'count', label: 'Items' },
            ]} />}
            <Input label={totalLabel} required type="number" min="0" step={unit === 'count' ? '1' : 'any'}
                value={manualTotal} onValueChange={setManualTotal} onBlur={() => setTotalTouched(true)}
                errorMessage={totalTouched || price !== '' || total !== '' ? checked.quantityError : undefined} />
        </div> : <div className="space-y-3">
            {lines.map(({ key, variant, quantity }, index) => (
                <div key={key} role="group" aria-label={`Offer item ${index + 1}`}
                    className="flex items-start gap-2 sm:gap-3">
                    <Select id={rowId + key} label="Variant" containerClassName="min-w-0 flex-1" value={variant.id}
                        options={variants.filter(item => item.id === variant.id || !selectedIds.has(item.id))
                            .map(item => ({ value: item.id, label: variantLabel(item, unit) }))}
                        onChange={id => {
                            const next = variants.find(item => item.id === id);
                            if (next) setLines(lines.map(line => line.key === key ? { ...line, variant: next } : line));
                        }} />
                    <Input label="Quantity" required type="number" min="1" step="1" inputMode="numeric"
                        containerClassName="w-24 sm:w-32" value={quantity} errorMessage={amount.quantityErrors[index]}
                        onValueChange={value => setLines(lines.map(line => line.key === key ? { ...line, quantity: value } : line))} />
                    {lines.length > 1 && <Button variant="ghost" className="mt-7 w-10 shrink-0 px-0"
                        aria-label={`Remove ${variant.label}`} onClick={() => setLines(lines.filter(line => line.key !== key))}>
                        <X size={17} aria-hidden="true" />
                    </Button>}
                </div>
            ))}
            {freeAmount !== null && <div className="flex items-start gap-2 sm:gap-3">
                <Input label={unit === 'count' ? 'Free items' : `Free amount (${unit})`} containerClassName="min-w-0 flex-1"
                    type="number" min="0" step={unit === 'count' ? '1' : 'any'} required autoFocus
                    value={freeAmount} onValueChange={setFreeAmount} onBlur={() => setFreeTouched(true)}
                    errorMessage={freeTouched || freeAmount !== '' ? amount.freeAmountError : undefined} />
                <Button aria-label="Remove free amount" variant="ghost" className="mt-7 w-10 px-0" onClick={() => setFreeAmount(null)}>
                    <X size={17} aria-hidden="true" />
                </Button>
            </div>}
            <div className="flex flex-wrap gap-2 empty:hidden">
                {unused.length > 0 && <Button variant="secondary" icon={<Plus size={15} aria-hidden="true" />}
                    onClick={addVariant}>Add product</Button>}
                {freeAmount === null && <Button variant="ghost" icon={<Plus size={15} aria-hidden="true" />}
                    onClick={() => { setFreeAmount(''); setFreeTouched(false); }}>Add free amount</Button>}
            </div>
        </div>}

        <Input label="Total price after discounts (RM)" required type="number" min="0" step="0.01" inputMode="decimal"
            value={price} onValueChange={setPrice} onBlur={() => setPriceTouched(true)}
            errorMessage={priceTouched || price !== '' ? checked.priceError : undefined} />
        <div aria-live="polite" aria-atomic="true">
            {!manual && !checked.quantityError && checked.normalized === null &&
                <p className="text-sm text-text-secondary">Total amount · {quantityText(Number(total), quantityUnit)}</p>}
            {checked.normalized !== null && <PriceResult data={data} product={product} unit={unit}
                amount={quantityText(Number(total), quantityUnit)} price={Number(price)} normalized={checked.normalized} mixed={mixed} sheets={sheets} />}
        </div>
    </div>;
}

function PriceResult({ data, product, unit, amount, price, normalized, mixed, sheets }: {
    data: InventoryData;
    product?: InventoryProduct;
    unit: InventoryUnit;
    amount: string;
    price: number;
    normalized: number;
    mixed: boolean;
    sheets: number | null;
}) {
    const comparison = product && !mixed ? comparePrice(data, product.id, { unit, sheets_per_item: sheets }, normalized) : null;
    const difference = comparison?.difference ?? null;
    const basis = unit === 'count' ? 'per item' : `per 100 ${unit}`;
    return <>
        <div className="space-y-1 rounded-lg bg-bg-subtle p-4">
            <p className="text-sm text-text-secondary">{money(price)} for {amount}</p>
            <p className="text-2xl font-bold">{money(normalized)} {basis}</p>
            {unit === 'count' && sheets && !mixed && <p className="text-sm">{sheets} sheets each</p>}
            {difference !== null && <p className="font-semibold">{Math.abs(difference) < 0.05
                ? 'The same as your usual price.'
                : `${Math.abs(difference).toFixed(1)}% ${difference < 0 ? 'cheaper' : 'more expensive'} than usual.`}</p>}
            {mixed && <p className="text-sm">Sheet counts vary. A comparison needs the same number of sheets per item.</p>}
            {comparison && <p className="text-sm text-text-secondary">{comparison.usual === null
                ? 'No comparable price history yet.'
                : `Your usual price is ${money(comparison.usual)} ${basis}.`}</p>}
        </div>
        {comparison && comparison.latest !== null && comparison.lowest !== null && <details className="mt-2 text-sm">
            <summary className="cursor-pointer py-3 font-semibold">Price history</summary>
            <dl className="grid grid-cols-2 gap-3">
                <div><dt className="text-text-secondary">Last paid</dt><dd>{money(comparison.latest)} {basis}</dd></div>
                <div><dt className="text-text-secondary">Lowest</dt><dd>{money(comparison.lowest)} {basis}</dd></div>
            </dl>
            <p className="mt-2 text-text-secondary">Your usual price uses all comparable purchases. Larger purchases count more.</p>
        </details>}
    </>;
}
