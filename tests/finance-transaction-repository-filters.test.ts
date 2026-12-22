import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getFinanceDashboard } from '@/lib/finance/core/service';
import {
    findFinanceTransaction,
    listFinanceReviewQueue,
    listFinanceTransactions,
} from '@/lib/finance/core/repository';

const database = vi.hoisted(() => {
    const result = { data: [], error: null };
    const query = {
        eq: vi.fn(),
        from: vi.fn(),
        gte: vi.fn(),
        is: vi.fn(),
        lte: vi.fn(),
        lt: vi.fn(),
        limit: vi.fn(),
        maybeSingle: vi.fn(),
        not: vi.fn(),
        or: vi.fn(),
        order: vi.fn(),
        range: vi.fn(),
        select: vi.fn(),
        rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
        then: (resolve: (value: typeof result) => unknown) => Promise.resolve(resolve(result)),
    };
    for (const method of ['eq', 'from', 'gte', 'is', 'lte', 'lt', 'limit', 'not', 'or', 'order', 'range', 'select'] as const) {
        query[method].mockReturnValue(query);
    }
    query.maybeSingle.mockResolvedValue(result);
    return query;
});

vi.mock('@/lib/supabase/admin', () => ({
    createAdminClient: () => database,
}));

beforeEach(() => {
    vi.clearAllMocks();
});

describe('Finance transaction repository filters', () => {
    it('reads saved balances by owner independently of the reporting month and day', async () => {
        const summary = await getFinanceDashboard('user-1', '2026-09', '2026-09-17');
        expect(database.rpc).toHaveBeenCalledWith('finance_source_balances', { p_user_id: 'user-1' });
        expect(summary.source_balances).toEqual([]);
    });

    it('filters only recent transactions by day while keeping monthly aggregation and tenant scope', async () => {
        await getFinanceDashboard('user-1', '2026-09', '2026-09-17');
        expect(database.rpc).toHaveBeenCalledWith('finance_budget_dashboard', { p_user_id: 'user-1', p_month: '2026-09' });
        expect(database.eq.mock.calls).toEqual([
            ['user_id', 'user-1'], ['status', 'confirmed'],
            ['user_id', 'user-1'], ['status', 'confirmed'], ['transaction_date', '2026-09-17'],
        ]);
        expect(database.limit).toHaveBeenCalledWith(6);
        expect(database.gte.mock.calls).toEqual([['transaction_date', '2026-09-01'], ['transaction_date', '2026-09-01']]);
    });

    it.each(['2026-09-31', '2026-10-01', 'bad-date'])('rejects an invalid day before querying: %s', async (date) => {
        await expect(getFinanceDashboard('user-1', '2026-09', date)).rejects.toThrow('Date must be a valid day in the selected month');
        expect(database.from).not.toHaveBeenCalled();
    });
    it.each([
        ['2026-09', '2026-09-01', '2026-10-01'],
        ['2026-12', '2026-12-01', '2027-01-01'],
        ['2024-02', '2024-02-01', '2024-03-01'],
    ])('limits recent dashboard transactions to the selected month %s', async (month, start, end) => {
        const summary = await getFinanceDashboard('user-1', month);

        expect(database.gte.mock.calls).toEqual([
            ['transaction_date', start], ['transaction_date', start],
        ]);
        expect(database.lt.mock.calls).toEqual([
            ['transaction_date', end], ['transaction_date', end],
        ]);
        expect(database.eq.mock.calls).toEqual([
            ['user_id', 'user-1'], ['status', 'confirmed'],
            ['user_id', 'user-1'], ['status', 'confirmed'],
        ]);
        expect(database.order.mock.calls).toContainEqual(['transaction_date', { ascending: false }]);
        expect(database.order.mock.calls).toContainEqual(['created_at', { ascending: false }]);
        expect(database.limit).toHaveBeenCalledWith(6);
        expect(database.from).toHaveBeenCalledWith('finance_ledger_entries');
        expect(database.select.mock.calls.some(([select]) => select.includes('id, direction, amount, merchant, transaction_date') && select.includes('split_payment_id'))).toBe(true);
        expect(summary.recent_transactions).toEqual([]);
        expect(summary.budget_cycles).toEqual([]);
        expect(database.rpc).toHaveBeenCalledWith('finance_budget_dashboard', {
            p_user_id: 'user-1', p_month: month,
        });
    });

    it.each(['income', 'expense', 'transfer', 'non_transfer'] as const)('applies the %s ledger filter before reading pages', async direction => {
        await listFinanceTransactions('owner', { status: 'confirmed', sourceId: null, query: null, categoryId: null, date: null, dateFrom: null, dateTo: null, direction, uncategorised: false, pageSize: 500 });
        if (direction === 'transfer') expect(database.not).toHaveBeenCalledWith('transfer_id', 'is', null);
        else {
            if (direction === 'non_transfer') expect(database.eq).not.toHaveBeenCalledWith('direction', expect.anything());
            else expect(database.eq).toHaveBeenCalledWith('direction', direction);
            expect(database.is).toHaveBeenCalledWith('transfer_id', null);
        }
    });

    it('scopes single-transaction reads to both the transaction and user', async () => {
        await findFinanceTransaction(
            'user-4',
            '00000000-0000-4000-8000-000000000004'
        );

        expect(database.eq.mock.calls).toContainEqual([
            'id',
            '00000000-0000-4000-8000-000000000004',
        ]);
        expect(database.eq.mock.calls).toContainEqual(['user_id', 'user-4']);
        expect(database.maybeSingle).toHaveBeenCalledOnce();
    });

    it('keeps tenant scope while filtering a category and exact date', async () => {
        await listFinanceTransactions('user-1', {
            status: 'confirmed',
            sourceId: null,
            query: null,
            categoryId: '00000000-0000-4000-8000-000000000001',
            date: '2026-08-13',
            dateFrom: null,
            dateTo: null,
            direction: null,
            uncategorised: false,
            pageSize: 100,
        });

        expect(database.eq.mock.calls).toContainEqual(['user_id', 'user-1']);
        expect(database.eq.mock.calls).toContainEqual([
            'category_id',
            '00000000-0000-4000-8000-000000000001',
        ]);
        expect(database.eq.mock.calls).toContainEqual(['transaction_date', '2026-08-13']);
    });

    it('keeps tenant scope while selecting transactions without a category', async () => {
        await listFinanceTransactions('user-2', {
            status: 'confirmed',
            sourceId: null,
            query: null,
            categoryId: null,
            date: null,
            dateFrom: null,
            dateTo: null,
            direction: null,
            uncategorised: true,
            pageSize: 100,
        });

        expect(database.eq.mock.calls).toContainEqual(['user_id', 'user-2']);
        expect(database.is).toHaveBeenCalledWith('category_id', null);
    });

    it('keeps tenant scope while filtering an inclusive range, source, and direction', async () => {
        await listFinanceTransactions('user-3', {
            status: 'confirmed',
            sourceId: '00000000-0000-4000-8000-000000000002',
            query: null,
            categoryId: null,
            date: null,
            dateFrom: '2026-08-01',
            dateTo: '2026-08-31',
            direction: 'expense',
            uncategorised: false,
            pageSize: 100,
        });

        expect(database.eq.mock.calls).toContainEqual(['user_id', 'user-3']);
        expect(database.eq.mock.calls).toContainEqual([
            'source_id',
            '00000000-0000-4000-8000-000000000002',
        ]);
        expect(database.eq.mock.calls).toContainEqual(['direction', 'expense']);
        expect(database.gte).toHaveBeenCalledWith('transaction_date', '2026-08-01');
        expect(database.lte).toHaveBeenCalledWith('transaction_date', '2026-08-31');
    });

    it('excludes superseded shares from review failures without dropping uncoded failures', async () => {
        await listFinanceReviewQueue('user-3');

        expect(database.eq.mock.calls).toContainEqual(['user_id', 'user-3']);
        expect(database.eq.mock.calls).toContainEqual(['status', 'failed']);
        expect(database.or).toHaveBeenCalledWith(
            'failure_code.is.null,failure_code.neq.share_batch_replaced'
        );
    });
});
