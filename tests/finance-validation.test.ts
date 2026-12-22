import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseFinanceSourceCreate, parseFinanceSourceUpdate } from '@/lib/finance/core/schemas';
import { FinanceApiError, financeApiRequest } from '@/lib/finance/core/client';
import {
    getFinanceTransactionFieldErrors,
    MAX_FINANCE_MERCHANT_LENGTH,
    MAX_FINANCE_NOTES_LENGTH,
    MAX_FINANCE_PAYEE_LENGTH,
    MAX_FINANCE_REFERENCE_LENGTH,
} from '@/lib/finance/core/values';

const validTransaction = {
    source_id: '0d56116f-4fa8-4ac8-9d78-95ac9d8186f2',
    category_id: '',
    direction: 'expense',
    amount: '12.34',
    merchant: '',
    has_payee: false,
    payee_name: '',
    reference_number: '',
    transaction_date: '2026-08-08',
    notes: '',
};

describe('Finance source tracking', () => {
    const id = validTransaction.source_id;

    it('defaults to off, accepts past and future dates and distinguishes omitted from cleared', () => {
        expect(parseFinanceSourceCreate({ name: 'Wallet' })).toMatchObject({ data: { balance_tracking_start_date: null } });
        for (const balance_tracking_start_date of ['2024-02-29', '2099-09-30', null]) {
            expect(parseFinanceSourceCreate({ name: 'Wallet', balance_tracking_start_date }))
                .toMatchObject({ data: { balance_tracking_start_date } });
            expect(parseFinanceSourceUpdate({ id, balance_tracking_start_date }))
                .toMatchObject({ data: { updates: { balance_tracking_start_date } } });
        }
        expect(parseFinanceSourceUpdate({ id, name: 'Bank' })).not.toHaveProperty('data.updates.balance_tracking_start_date');
        expect(parseFinanceSourceUpdate({ id, is_archived: true, balance_tracking_start_date: null })).toHaveProperty('error');
    });

    it.each(['2026-02-29', '2026-09-31', '', true, 20261201])('rejects an invalid date %s', (value) => {
        expect(parseFinanceSourceCreate({ name: 'Bank', balance_tracking_start_date: value })).toHaveProperty('error');
        expect(parseFinanceSourceUpdate({ id, balance_tracking_start_date: value })).toHaveProperty('error');
    });
});

describe('Finance transaction validation', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('accepts an optional merchant and no payee', () => {
        expect(getFinanceTransactionFieldErrors(validTransaction, '2026-08-09')).toEqual({});
    });

    it('requires a payee name only when Is a payee is selected', () => {
        expect(getFinanceTransactionFieldErrors({
            ...validTransaction,
            has_payee: true,
        }, '2026-08-09')).toEqual({ payee_name: 'Enter the payee name' });
        expect(getFinanceTransactionFieldErrors({
            ...validTransaction,
            payee_name: 'Alice Tan',
        }, '2026-08-09')).toEqual({
            has_payee: 'Select "Is a payee" to save a payee name',
        });
        expect(getFinanceTransactionFieldErrors({
            ...validTransaction,
            has_payee: true,
            payee_name: 'Alice Tan',
        }, '2026-08-09')).toEqual({});
        expect(getFinanceTransactionFieldErrors({
            ...validTransaction,
            has_payee: true,
            payee_name: '---',
        }, '2026-08-09')).toEqual({ payee_name: 'Payee must contain a letter or number' });
    });

    it('returns every invalid field in one validation pass', () => {
        const errors = getFinanceTransactionFieldErrors({
            ...validTransaction,
            source_id: '',
            direction: 'sideways',
            amount: '0',
            merchant: 'm'.repeat(MAX_FINANCE_MERCHANT_LENGTH + 1),
            has_payee: true,
            payee_name: 'p'.repeat(MAX_FINANCE_PAYEE_LENGTH + 1),
            reference_number: 'r'.repeat(MAX_FINANCE_REFERENCE_LENGTH + 1),
            transaction_date: '2026-08-10',
            notes: 'n'.repeat(MAX_FINANCE_NOTES_LENGTH + 1),
        }, '2026-08-09');

        expect(Object.keys(errors).sort()).toEqual([
            'amount',
            'direction',
            'merchant',
            'notes',
            'payee_name',
            'reference_number',
            'source_id',
            'transaction_date',
        ]);
    });

    it('validates source and category identifiers on API inputs', () => {
        expect(getFinanceTransactionFieldErrors({
            ...validTransaction,
            source_id: 'bad',
            category_id: 'also-bad',
        }, '2026-08-09', { validateIds: true })).toEqual({
            source_id: 'Choose a valid source',
            category_id: 'Choose a valid category',
        });
    });

    it('preserves structured field errors from Finance API responses', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
            error: 'Check the highlighted fields',
            field_errors: {
                payee_name: 'Enter the payee name',
                amount: 'Enter a valid amount',
                ignored: 42,
            },
        }), { status: 422, headers: { 'Content-Type': 'application/json' } })));

        await expect(financeApiRequest('/api/finance/transactions')).rejects.toMatchObject({
            status: 422,
            fieldErrors: {
                payee_name: 'Enter the payee name',
                amount: 'Enter a valid amount',
            },
        });

        try {
            await financeApiRequest('/api/finance/transactions');
        } catch (error) {
            expect(error).toBeInstanceOf(FinanceApiError);
            expect((error as FinanceApiError).fieldErrors).not.toHaveProperty('ignored');
        }
    });
});
