import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { submitFinanceFormOnEnter } from '@/app/finance/_components/submitFinanceFormOnEnter';

function renderForm({ disabled = false, hasSubmit = true, alreadyHandled = false } = {}) {
    render(<>
        <form id="other-form" />
        <form aria-label="Transaction" onKeyDown={event => {
            if (alreadyHandled) event.preventDefault();
            submitFinanceFormOnEnter(event);
        }}>
            <textarea aria-label="Notes" />
            <textarea aria-label="Other form notes" form="other-form" />
            <input aria-label="Merchant" />
            {hasSubmit && <button type="submit" disabled={disabled}>Save</button>}
        </form>
    </>);
    const form = screen.getByRole<HTMLFormElement>('form', { name: 'Transaction' });
    const requestSubmit = vi.spyOn(form, 'requestSubmit').mockImplementation(() => undefined);
    return { requestSubmit, notes: screen.getByRole('textbox', { name: 'Notes' }) };
}

it('submits from payment notes on Enter and prevents a newline', () => {
    const { requestSubmit, notes } = renderForm();
    expect(fireEvent.keyDown(notes, { key: 'Enter' })).toBe(false);
    expect(requestSubmit).toHaveBeenCalledExactlyOnceWith(screen.getByRole('button', { name: 'Save' }));
});

it.each([
    { key: 'a' },
    { key: 'Enter', isComposing: true },
    { key: 'Enter', shiftKey: true },
    { key: 'Enter', altKey: true },
    { key: 'Enter', ctrlKey: true },
    { key: 'Enter', metaKey: true },
])('leaves ordinary editing and composition alone for %j', keys => {
    const { requestSubmit, notes } = renderForm();
    expect(fireEvent.keyDown(notes, keys)).toBe(true);
    expect(requestSubmit).not.toHaveBeenCalled();
});

it('lets the browser handle the normal text input and leaves other forms alone', () => {
    const { requestSubmit } = renderForm();
    for (const name of ['Merchant', 'Other form notes']) {
        expect(fireEvent.keyDown(screen.getByRole('textbox', { name }), { key: 'Enter' })).toBe(true);
    }
    expect(requestSubmit).not.toHaveBeenCalled();
});

it.each([
    { options: { disabled: true }, repeat: false },
    { options: { hasSubmit: false }, repeat: false },
    { options: { alreadyHandled: true }, repeat: false },
    { options: {}, repeat: true },
])('does not submit when submission is unavailable or Enter is repeated (%j)', ({ options, repeat }) => {
    const { requestSubmit, notes } = renderForm(options);
    expect(fireEvent.keyDown(notes, { key: 'Enter', repeat })).toBe(false);
    expect(requestSubmit).not.toHaveBeenCalled();
});
