import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { checkedUnitPrice } from '@/lib/inventory/core/price-check';
import { PriceCheck } from '@/app/inventory/_components/PriceCheck';
import { inventoryFixture, inventoryIds as id } from '../fixtures/inventory';

afterEach(cleanup);

it.each(['', ' ', '0', '-1', 'NaN', 'Infinity', '1e999', '0x10'])('rejects invalid volume %j without inventing zero', (volume) => {
    expect(checkedUnitPrice('10', volume, 'ml').normalized).toBeNull();
});
it.each(['', ' ', '-1', 'NaN', 'Infinity', '0x10'])('rejects invalid price %j', (price) => {
    expect(checkedUnitPrice(price, '70', 'ml').normalized).toBeNull();
});
it('normalizes bundles and preserves free samples', () => {
    expect(checkedUnitPrice('38', '76', 'ml').normalized).toBe(50);
    expect(checkedUnitPrice('0', '3', 'ml').normalized).toBe(0);
    expect(checkedUnitPrice('10', '5', 'count').normalized).toBe(2);
    expect(checkedUnitPrice('10', '1.5', 'count').normalized).toBeNull();
});
it('counts each saved variant and the free amount once and restores the offer after manual entry', () => {
    render(<PriceCheck data={inventoryFixture} initialProductId={id.shampoo} />);
    fireEvent.change(screen.getByLabelText(/Quantity/), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add product' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add free amount' }));
    fireEvent.change(screen.getByLabelText(/Free amount/), { target: { value: '50' } });
    fireEvent.change(screen.getByLabelText(/Total price/), { target: { value: '65' } });
    expect(screen.getByText(/RM\s*5\.00 per 100 ml/)).toBeTruthy();
    expect(screen.getByText(/for 1,300 ml/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Enter total amount' }));
    expect(screen.queryByLabelText(/Quantity/)).toBeNull();
    expect(screen.queryByLabelText(/Free amount/)).toBeNull();
    fireEvent.change(screen.getByLabelText(/Total volume/), { target: { value: '1000' } });
    expect(screen.getByText(/RM\s*6\.50 per 100 ml/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Saved variants' }));
    expect(screen.getByText(/for 1,300 ml/)).toBeTruthy();
    fireEvent.change(screen.getAllByLabelText(/Quantity/)[0], { target: { value: '1.5' } });
    expect(screen.queryByText(/per 100 ml/)).toBeNull();
    expect(screen.getByText('Enter a whole quantity greater than zero.')).toBeTruthy();
});

it('keeps the per-item price but skips history across incompatible sheet counts', () => {
    const data = structuredClone(inventoryFixture);
    data.variants.push({ ...data.variants[2], id: 'double', label: 'Double', sheets_per_item: 200 });
    render(<PriceCheck data={data} initialProductId={id.tissues} />);
    fireEvent.change(screen.getByLabelText(/Total price/), { target: { value: '30' } });
    expect(screen.getByText(/100\.0% more expensive/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add product' }));
    expect(screen.getByText(/RM\s*3\.00 per item/)).toBeTruthy();
    expect(screen.getByText(/Sheet counts vary/)).toBeTruthy();
    expect(screen.queryByText('Price history')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Double' }));
    expect(screen.getByText('Price history')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add free amount' }));
    fireEvent.change(screen.getByLabelText(/Free items/), { target: { value: '0.5' } });
    expect(screen.getByText('Enter a whole number of items.')).toBeTruthy();
    expect(screen.queryByText(/per item/)).toBeNull();
});

it('works with no saved products and reports invalid volume with zero-price samples', () => {
    render(<PriceCheck data={{ products: [], variants: [], purchases: [], usages: [], categories: [], subcategories: [] }} />);
    fireEvent.change(screen.getByLabelText(/Total volume/), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText(/Total price/), { target: { value: '0' } });
    expect(screen.getByText(/RM\s*0\.00 per 100 ml/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Total volume/), { target: { value: '0' } });
    expect(screen.queryByText(/per 100 ml/)).toBeNull();
    expect(screen.getByText('Enter a total greater than zero.')).toBeTruthy();
});

it('shows unit price with missing history and avoids a percentage against a zero baseline', () => {
    const data = structuredClone(inventoryFixture);
    data.purchases = [];
    const view = render(<PriceCheck data={data} initialProductId={id.shampoo} />);
    fireEvent.change(screen.getByLabelText(/Total price/), { target: { value: '10' } });
    expect(screen.getByText(/RM\s*2\.00 per 100 ml/)).toBeTruthy();
    expect(screen.getByText('No comparable price history yet.')).toBeTruthy();
    data.purchases = [{ ...inventoryFixture.purchases[0], total_paid: 0 }];
    view.rerender(<PriceCheck data={data} initialProductId={id.shampoo} />);
    expect(screen.getByText(/Your usual price is RM\s*0\.00/)).toBeTruthy();
    expect(screen.queryByText(/%/)).toBeNull();
});
