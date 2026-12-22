import { describe, expect, it } from 'vitest';
import { parseInventoryMutation } from '@/lib/inventory/core/validation';
import { inventoryFixture, inventoryIds as id } from '../fixtures/inventory';

const product = { ...inventoryFixture.products[0], variants: inventoryFixture.variants.slice(0, 2) };
const line = { variant_id: id.large, product_revision: 1, quantity: 2, price: 18, price_mode: 'unit', in_use_quantity: 0, started_on: null };
describe('Inventory validation', () => {
    it('validates product deletion identity and revision without accepting ownership', () => {
        expect(parseInventoryMutation({ action: 'delete_product', user_id: 'untrusted', payload: { id: id.shampoo, revision: 1, user_id: 'untrusted' } }))
            .toEqual({ action: 'delete_product', payload: { id: id.shampoo, revision: 1 } });
        for (const payload of [{ id: 'bad', revision: 1 }, { id: id.shampoo, revision: 0 }, { id: id.shampoo, revision: 1.5 }, { id: id.shampoo }]) {
            expect(() => parseInventoryMutation({ action: 'delete_product', payload })).toThrow();
        }
    });
    const purchaseEdit = { receipt_id: id.purchase, revision: 1, kind: 'purchase', purchased_on: '2026-01-01', lines: [{ purchase_id: id.largeBatch, quantity: 2, total_paid: 36 }] };
    it('validates purchase corrections and supports unknown existing-stock prices', () => {
        expect(parseInventoryMutation({ action: 'edit_purchase', payload: purchaseEdit }).payload).toEqual(purchaseEdit);
        expect(parseInventoryMutation({ action: 'edit_purchase', payload: { ...purchaseEdit, kind: 'existing', purchased_on: null, lines: [{ ...purchaseEdit.lines[0], total_paid: null }] } }).action).toBe('edit_purchase');
    });
    it('trims receipt titles and allows clearing them on edit', () => {
        const payload = { kind: 'purchase', purchased_on: '2026-01-01', lines: [line], bundle_title: '  Travel set  ' };
        expect(parseInventoryMutation({ action: 'receive', payload }).payload).toMatchObject({ bundle_title: 'Travel set' });
        expect(parseInventoryMutation({ action: 'edit_purchase', payload: { ...purchaseEdit, bundle_title: '  ' } }).payload)
            .toMatchObject({ bundle_title: null });
        for (const bundle_title of [123, 'a'.repeat(121)]) {
            expect(() => parseInventoryMutation({ action: 'receive', payload: { ...payload, bundle_title } })).toThrow('Bundle title');
        }
    });
    it('accepts an explicit Finance link only as a valid ID', () => {
        expect(parseInventoryMutation({ action: 'edit_purchase', payload: { ...purchaseEdit, finance_transaction_id: id.purchase } }).payload).toMatchObject({ finance_transaction_id: id.purchase });
        for (const value of [null, '', 'invalid']) expect(() => parseInventoryMutation({ action: 'edit_purchase', payload: { ...purchaseEdit, finance_transaction_id: value } })).toThrow();
    });
    it.each([{ revision: 0 }, { purchased_on: null }, { lines: [] }, { lines: [purchaseEdit.lines[0], purchaseEdit.lines[0]] },
        ...[{ quantity: 0 }, { quantity: 1.5 }, { total_paid: null }, { total_paid: -1 }, { total_paid: 1.001 }].map((change) => ({ lines: [{ ...purchaseEdit.lines[0], ...change }] }))
    ])('rejects invalid purchase corrections %o', (change) => {
        expect(() => parseInventoryMutation({ action: 'edit_purchase', payload: { ...purchaseEdit, ...change } })).toThrow();
    });
    it.each([undefined, null, '', '   '])('accepts an omitted subcategory (%s)', (subcategory) => {
        expect(parseInventoryMutation({ action: 'save_product', payload: { ...product, subcategory } }).payload).toMatchObject({ subcategory: null });
    });
    it('trims subcategories and rejects invalid values', () => {
        expect(parseInventoryMutation({ action: 'save_product', payload: { ...product, subcategory: ' Shampoo ' } }).payload).toMatchObject({ subcategory: 'Shampoo' });
        for (const subcategory of [12, {}, 'x'.repeat(61)]) expect(() => parseInventoryMutation({ action: 'save_product', payload: { ...product, subcategory } })).toThrow('Subcategory');
    });
    it('accepts size variants and trims catalogue text', () => {
        const parsed = parseInventoryMutation({ action: 'save_product', payload: { ...product, name: ' Shampoo ' } });
        expect(parsed.payload).toMatchObject({ name: 'Shampoo', variants: expect.any(Array) });
    });
    it.each([null, [], { action: 'other', payload: {} }, { action: 'start', payload: {} }])('rejects malformed mutations', (input) => {
        expect(() => parseInventoryMutation(input)).toThrow();
    });
    it.each([{ quantity: 0 }, { quantity: 1.5 }, { price: -1 }, { price: 0.001 }, { price: null }, { price: NaN }, { in_use_quantity: 1 }, { variant_id: 'foreign-shape' }])('rejects invalid receipt values %o', (change) => {
        expect(() => parseInventoryMutation({ action: 'receive', payload: { kind: 'purchase', purchased_on: '2026-01-01', lines: [{ ...line, ...change }] } })).toThrow();
    });
    it('supports existing opened stock with unknown historical values', () => {
        expect(parseInventoryMutation({ action: 'receive', payload: { kind: 'existing', purchased_on: null, lines: [{ ...line, price: null, in_use_quantity: 1 }] } }).action).toBe('receive');
    });
    it.each(['2026-02-30', '2100-01-01', '1899-12-31'])('rejects impossible or unsupported dates %s', (date) => {
        expect(() => parseInventoryMutation({ action: 'start', payload: { purchase_id: id.largeBatch, started_on: date } })).toThrow();
    });
    it('rejects backwards usage dates and unsupported stock adjustments', () => {
        expect(() => parseInventoryMutation({ action: 'finish', payload: { usage_id: id.active, revision: 1, started_on: '2026-02-01', finished_on: '2026-01-01' } })).toThrow();
        expect(() => parseInventoryMutation({ action: 'adjust', payload: { purchase_id: id.largeBatch, usage_id: null, quantity: -2, reason: 'lost', adjusted_on: '2026-01-01' } })).toThrow();
    });
    it('requires count variants to represent one usable item and unique variant names', () => {
        expect(() => parseInventoryMutation({ action: 'save_product', payload: { ...product, unit: 'count' } })).toThrow();
        expect(() => parseInventoryMutation({ action: 'save_product', payload: { ...product, variants: [product.variants[0], { ...product.variants[1], label: product.variants[0].label }] } })).toThrow();
    });
    it('never copies request-provided ownership into a validated mutation', () => {
        expect(parseInventoryMutation({ action: 'save_product', user_id: 'attacker', payload: { ...product, user_id: 'attacker' } })).not.toHaveProperty('payload.user_id');
    });
});
