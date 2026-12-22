import type { InventoryUnit, InventoryVariant } from '@/lib/types';

export function priceCheckNumber(value: string) {
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim())) return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
}

function checkAmount(total: string, unit: InventoryUnit) {
    const quantity = priceCheckNumber(total);
    if (quantity === null || quantity <= 0) return { quantity: null, error: 'Enter a total greater than zero.' };
    if (unit === 'count' && !Number.isSafeInteger(quantity)) return { quantity: null, error: 'Enter a whole number of items.' };
    return { quantity, error: undefined };
}

export function offerAmount(
    lines: { variant: InventoryVariant; quantity: string }[],
    freeAmount: string | null,
    unit: InventoryUnit,
) {
    const extra = freeAmount === null ? { quantity: 0, error: undefined } : checkAmount(freeAmount, unit);
    const quantityErrors: (string | undefined)[] = [];
    let total = extra.quantity ?? 0;
    for (const { variant, quantity } of lines) {
        const packs = priceCheckNumber(quantity);
        if (packs === null || !Number.isSafeInteger(packs) || packs <= 0) {
            quantityErrors.push('Enter a whole quantity greater than zero.');
            continue;
        }
        total += variant.size * variant.pack_quantity * packs;
        quantityErrors.push(undefined);
    }
    return {
        total: extra.error || quantityErrors.some(Boolean) ? null : total,
        quantityErrors,
        freeAmountError: extra.error,
    };
}

export function checkedUnitPrice(price: string, total: string, unit: InventoryUnit) {
    const amount = priceCheckNumber(price);
    const { quantity, error: quantityError } = checkAmount(total, unit);
    const priceError = amount === null ? 'Enter a price of zero or more.' : undefined;
    const normalized = amount !== null && quantity !== null ? amount / quantity * (unit === 'count' ? 1 : 100) : null;
    return { priceError, quantityError, normalized: normalized !== null && Number.isFinite(normalized) ? normalized : null };
}
