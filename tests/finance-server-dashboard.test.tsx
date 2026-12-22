vi.mock('@/app/finance/_components/FinanceReferenceData', async (original) => ({ ...await original<object>(), useFinanceReferenceData: () => ({ tags: [], status: 'ready' }) }));
import fs from 'node:fs';
import path from 'node:path';
import { ReactNode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceDashboardClient } from '@/app/finance/_components/FinanceDashboardClient';
import FinanceError from '@/app/finance/error';
import FinancePage from '@/app/finance/page';
import { resolveFinanceDashboardMonth } from '@/lib/finance/dashboard';
import { FinanceDashboardSummary } from '@/lib/types';
import { dashboardBudgetMonths } from './fixtures/finance-dashboard-budgets';

const {
    dashboardService,
    pageAccess,
    redirectTo,
    routerPush,
} = vi.hoisted(() => ({
    dashboardService: vi.fn(),
    pageAccess: vi.fn(),
    redirectTo: vi.fn((href: string) => {
        throw new Error(`redirect:${href}`);
    }),
    routerPush: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    redirect: redirectTo,
    useRouter: () => ({ push: routerPush, replace: routerPush }),
    useSearchParams: () => new URLSearchParams(),
    usePathname: () => '/finance',
}));
vi.mock('@/lib/finance/core/pageAccess', () => ({
    requireFinancePageAccess: pageAccess,
}));
vi.mock('@/lib/finance/core/service', () => ({
    getFinanceDashboard: dashboardService,
}));
vi.mock('@/components/organisms/AppShell', () => ({
    AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/atoms/MonthPicker', () => ({
    MonthPicker: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
        <button type="button" onClick={() => onChange('2026-06')}>Selected month {value}</button>
    ),
}));
vi.mock('recharts', () => {
    const ChartPart = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
    return {
        Bar: ChartPart,
        BarChart: ChartPart,
        CartesianGrid: ChartPart,
        Cell: ChartPart,
        Pie: ({ data, children }: { data: Array<{ amount: number }>; children: ReactNode }) => (
            <div data-testid="category-donut" data-amounts={JSON.stringify(data.map((item) => item.amount))}>{children}</div>
        ),
        PieChart: ChartPart,
        ResponsiveContainer: ChartPart,
        Tooltip: ChartPart,
        XAxis: ChartPart,
        YAxis: ChartPart,
    };
});

const summary: FinanceDashboardSummary = {
    total_expense: 25,
    total_income: 100,
    net_cash_flow: 75,
    recent_transactions: [],
    net_by_category: [{
        category_id: '20000000-0000-4000-8000-000000000001',
        label: 'Food',
        amount: 25,
    }],
    daily_cash_flow: [{
        date: '2026-05-01',
        label: '1',
        income: 100,
        expense: 25,
    }],
};

describe('server-rendered Finance dashboard', () => {
    it('links balances to their full tracking period across reporting months and disables future ranges', () => {
        const wallet = {
            source_id: '20000000-0000-4000-8000-000000000001', name: 'TnG', balance: '-1250.50',
            start_date: '2026-06-05', as_of: '2026-10-02',
        };
        const future = {
            ...wallet, source_id: '20000000-0000-4000-8000-000000000002', name: 'Cash',
            start_date: '2026-12-01', balance: '0.00',
        };
        const props = { month: '2026-05', today: wallet.as_of, selectedDate: '2026-05-12' };
        const { rerender } = render(<FinanceDashboardClient {...props}
            summary={{ ...summary, source_balances: [wallet, future] }} />);

        const cards = within(screen.getByRole('region', { name: 'Balances today' }));
        expect(cards.getByText('-RM 1,250.50')).toBeTruthy();
        const link = cards.getByRole<HTMLAnchorElement>('link', { name: 'View transactions for TnG' });
        const url = new URL(link.href);
        expect(url.pathname).toBe('/finance/transactions');
        expect(Object.fromEntries(url.searchParams)).toEqual({
            source_id: wallet.source_id, date_from: wallet.start_date, date_to: wallet.as_of,
        });
        expect(cards.getByRole('button', { name: 'View transactions for Cash' }).hasAttribute('disabled')).toBe(true);

        rerender(<FinanceDashboardClient {...props} summary={{ ...summary, source_balances: [] }} />);
        expect(screen.queryByRole('region', { name: 'Balances today' })).toBeNull();
    });

    it('renders separate frozen cards with their own totals and no link to current-cycle details', () => {
        render(<FinanceDashboardClient month="2026-09" today="2026-10-02" summary={{ ...summary, budget_cycles: dashboardBudgetMonths['2026-09'] }} />);
        const budgets = screen.getByRole('region', { name: 'Budget cycles' });
        expect(within(budgets).getAllByRole('article')).toHaveLength(2);
        expect(within(budgets).getAllByRole('heading', { name: 'Weekly groceries' })).toHaveLength(2);
        expect(within(budgets).getByText('14 to 20 Sept 2026')).toBeDefined();
        expect(within(budgets).getByText('21 to 27 Sept 2026')).toBeDefined();
        expect(budgets.textContent).toContain('RM 60.00 remaining');
        expect(budgets.textContent).toContain('RM 25.00 over');
        expect(within(budgets).getAllByRole('link')).toHaveLength(1);
    });
    it('shows an empty reporting month without falling back to current budgets', () => {
        render(<FinanceDashboardClient month="2026-08" today="2026-10-02" summary={{ ...summary, budget_cycles: [] }} />);
        expect(screen.getByText('No budget cycles for this month.')).toBeDefined();
    });
    it('keeps current-month cards linked to their active budget', () => {
        render(<FinanceDashboardClient month="2026-10" today="2026-10-02" summary={{ ...summary, budget_cycles: dashboardBudgetMonths['2026-10'] }} />);
        const budgets = screen.getByRole('region', { name: 'Active budgets' });
        expect(within(budgets).getByRole('link', { name: /October groceries/ }).getAttribute('href')).toContain(dashboardBudgetMonths['2026-10'][0].budget_id);
        expect(budgets.textContent).toContain('RM 176.70 remaining');
    });
    beforeEach(() => {
        dashboardService.mockReset();
        pageAccess.mockReset();
        redirectTo.mockClear();
        routerPush.mockReset();
        pageAccess.mockResolvedValue({ user: { id: 'user-1' } });
        dashboardService.mockResolvedValue(summary);
    });

    it('resolves valid months and uses the Kuala Lumpur month by default', () => {
        const afterMalaysiaMidnight = new Date('2026-08-31T16:30:00.000Z');

        expect(resolveFinanceDashboardMonth(undefined, afterMalaysiaMidnight)).toEqual({
            defaultMonth: '2026-09',
            month: '2026-09',
        });
        expect(resolveFinanceDashboardMonth(['2026-05', '2026-04'], afterMalaysiaMidnight)).toEqual({
            defaultMonth: '2026-09',
            month: '2026-05',
        });
        expect(resolveFinanceDashboardMonth('2026-13', afterMalaysiaMidnight)).toEqual({
            defaultMonth: '2026-09',
            month: null,
        });
    });

    it('renders server-provided data and navigates months through the URL', () => {
        render(<FinanceDashboardClient month="2026-05" today="2026-05-21" summary={summary} />);

        expect(screen.getByText('RM 100.00')).toBeTruthy();
        expect(screen.getByRole('link', { name: /Food/ }).getAttribute('href'))
            .toContain('category_id=20000000-0000-4000-8000-000000000001');

        fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
        expect(routerPush).toHaveBeenLastCalledWith('/finance?month=2026-04');

        fireEvent.click(screen.getByRole('button', { name: 'Selected month 2026-05' }));
        expect(routerPush).toHaveBeenLastCalledWith('/finance?month=2026-06');
    });

    it.each([['2024-02', '29'], ['2025-02', '28'], ['2026-04', '30'], ['2026-12', '31']])('keeps category links inside the selected month %s, even when a day is selected', (month, lastDay) => {
        render(<FinanceDashboardClient month={month} today="2026-12-31" selectedDate={`${month}-12`} summary={{ ...summary,
            net_by_category: [...summary.net_by_category, { category_id: null, label: 'Uncategorised', amount: 1 }],
        }} />);
        const list = within(screen.getByRole('list', { name: 'Spending categories' }));
        const food = new URL(list.getByRole('link', { name: /Food/ }).getAttribute('href')!, 'https://example.test');
        expect(Object.fromEntries(food.searchParams)).toEqual({
            category_id: summary.net_by_category[0].category_id,
            date_from: `${month}-01`, date_to: `${month}-${lastDay}`,
        });
        const uncategorised = new URL(list.getByRole('link', { name: /Uncategorised/ }).getAttribute('href')!, 'https://example.test');
        expect(Object.fromEntries(uncategorised.searchParams)).toEqual({
            uncategorised: 'true', date_from: `${month}-01`, date_to: `${month}-${lastDay}`,
        });
    });

    it('displays signed category totals including fully offset and income-only categories', () => {
        render(<FinanceDashboardClient month="2026-05" today="2026-05-21" summary={{ ...summary, net_by_category: [
            { category_id: 'food', label: 'Food', amount: 15 },
            { category_id: 'refund', label: 'Refunded', amount: 0 },
            { category_id: 'salary', label: 'Salary', amount: -90 },
        ] }} />);
        expect(screen.getByRole('heading', { name: 'Spending by category' })).toBeTruthy();
        expect(screen.queryByText('Expenses minus income')).toBeNull();
        expect(screen.getByRole('link', { name: /Food/ }).textContent).toContain('15.00');
        expect(screen.getByRole('link', { name: /Refunded/ }).textContent).toContain('0.00');
        expect(screen.getByRole('link', { name: /Salary/ }).textContent).toMatch(/-RM\s90\.00/);
        expect(screen.getByTestId('category-donut').getAttribute('data-amounts')).toBe('[15]');
    });

    it('keeps labels but omits the donut when every category is zero or negative', () => {
        render(<FinanceDashboardClient month="2026-05" today="2026-05-21" summary={{ ...summary, net_by_category: [
            { category_id: 'refund', label: 'Refunded', amount: 0 },
            { category_id: 'salary', label: 'Salary', amount: -90 },
        ] }} />);
        expect(screen.queryByTestId('category-donut')).toBeNull();
        expect(screen.getByRole('link', { name: /Refunded/ })).toBeTruthy();
        expect(screen.getByRole('link', { name: /Salary/ })).toBeTruthy();
    });

    it('caps the category list at five, expands without losing categories, and resets for another month', () => {
        const many = { ...summary, net_by_category: Array.from({ length: 9 }, (_, index) => ({ category_id: String(index), label: `Category ${index}`, amount: 9 - index })) };
        const { rerender } = render(<FinanceDashboardClient month="2026-05" today="2026-05-21" summary={many} />);
        const list = screen.getByRole('list', { name: 'Spending categories' });
        expect(within(list).getAllByRole('link')).toHaveLength(5);
        fireEvent.click(screen.getByRole('button', { name: 'View all 9 categories' }));
        expect(within(list).getAllByRole('link')).toHaveLength(9);
        expect(list.className).toContain('max-h-60');
        fireEvent.click(screen.getByRole('button', { name: 'Show fewer' }));
        expect(within(list).getAllByRole('link')).toHaveLength(5);
        fireEvent.click(screen.getByRole('button', { name: 'View all 9 categories' }));
        rerender(<FinanceDashboardClient month="2026-06" today="2026-06-21" summary={many} />);
        expect(within(list).getAllByRole('link')).toHaveLength(5);
        expect(screen.getByRole('region', { name: 'Selected day' }).textContent).toContain('21 Jun 2026');
    });

    it('filters the dashboard by a clicked date and clears that filter without scrolling', () => {
        const { rerender } = render(<FinanceDashboardClient month="2026-05" today="2026-05-21" summary={summary} />);
        fireEvent.click(screen.getByRole('button', { name: /^12 May 2026,/ }));
        expect(routerPush).toHaveBeenLastCalledWith('/finance?month=2026-05&date=2026-05-12', { scroll: false });
        rerender(<FinanceDashboardClient month="2026-05" today="2026-05-21" selectedDate="2026-05-12" summary={summary} />);
        expect(screen.getByRole('heading', { name: 'Transactions for 12 May 2026' })).toBeTruthy();
        expect(screen.getByText('No transactions for this day.')).toBeTruthy();
        expect(screen.queryByRole('link', { name: 'View transactions' })).toBeNull();
        expect(screen.getByRole('link', { name: 'View all' }).getAttribute('href')).toBe('/finance/transactions?date=2026-05-12');
        fireEvent.click(screen.getByRole('button', { name: 'Clear day filter' }));
        expect(routerPush).toHaveBeenLastCalledWith('/finance?month=2026-05', { scroll: false });
    });

    it.each(['include', 'exclude'])('ignores legacy dashboard tag parameters in %s mode', async (tagMode) => {
        const tagIds = ['10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002'];
        const page = await FinancePage({ searchParams: Promise.resolve({
            month: '2026-05', date: '2026-05-12', tag_ids: tagIds.join(','), tag_mode: tagMode,
        }) });
        expect(dashboardService).toHaveBeenCalledExactlyOnceWith('user-1', '2026-05', '2026-05-12');
        expect(page.props.summary).toBe(summary);
    });

    it('passes a valid selected date to the authorized server query', async () => {
        const page = await FinancePage({ searchParams: Promise.resolve({ month: '2026-05', date: '2026-05-12' }) });
        expect(dashboardService).toHaveBeenCalledWith('user-1', '2026-05', '2026-05-12');
        expect(page.props.selectedDate).toBe('2026-05-12');
    });

    it.each([['2026-05', '2026-05-32'], ['2026-05', '2026-06-01'], ['9999-01', '9999-01-01']])('rejects invalid, out-of-month or future days: %s %s', async (month, date) => {
        await expect(FinancePage({ searchParams: Promise.resolve({ month, date }) })).rejects.toThrow(`redirect:/finance?month=${month}`);
        expect(dashboardService).not.toHaveBeenCalled();
    });

    it('authorizes before loading the tenant-scoped dashboard summary', async () => {
        const page = await FinancePage({
            searchParams: Promise.resolve({ month: '2026-05' }),
        });

        expect(pageAccess).toHaveBeenCalledOnce();
        expect(dashboardService).toHaveBeenCalledWith('user-1', '2026-05', null);
        expect(page.type).toBe(FinanceDashboardClient);
        expect(page.props).toEqual({ month: '2026-05', today: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), selectedDate: null, summary });
    });

    it('authorizes before redirecting an invalid month', async () => {
        await expect(FinancePage({
            searchParams: Promise.resolve({ month: 'invalid' }),
        })).rejects.toThrow(/^redirect:\/finance\?month=\d{4}-\d{2}$/);

        expect(pageAccess).toHaveBeenCalledOnce();
        expect(dashboardService).not.toHaveBeenCalled();
        expect(pageAccess.mock.invocationCallOrder[0])
            .toBeLessThan(redirectTo.mock.invocationCallOrder[0]);
    });

    it('provides a retry action for dashboard failures', () => {
        const reset = vi.fn();
        render(<FinanceError error={new Error('private failure')} reset={reset} />);

        expect(screen.getByRole('alert').textContent).not.toContain('private failure');
        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
        expect(reset).toHaveBeenCalledOnce();
    });

    it('keeps auth request-scoped and removes the browser dashboard endpoint', () => {
        const root = path.resolve(import.meta.dirname, '..');
        const pageSource = fs.readFileSync(path.join(root, 'app', 'finance', 'page.tsx'), 'utf8');
        const clientSource = fs.readFileSync(path.join(
            root,
            'app',
            'finance',
            '_components',
            'FinanceDashboardClient.tsx'
        ), 'utf8');
        const layoutSource = fs.readFileSync(path.join(root, 'app', 'finance', 'layout.tsx'), 'utf8');
        const accessSource = fs.readFileSync(path.join(root, 'lib', 'finance', 'core', 'pageAccess.ts'), 'utf8');

        expect(pageSource).not.toMatch(/^['"]use client['"]/);
        expect(pageSource).toContain('getFinanceDashboard(session.user.id, month, selectedDate)');
        expect(clientSource).not.toContain('financeApiRequest');
        expect(clientSource).not.toContain('useEffect');
        expect(layoutSource).toContain('requireFinancePageAccess');
        expect(accessSource).toContain('cache(async () =>');
        expect(accessSource).toContain("import 'server-only'");
        expect(fs.existsSync(path.join(root, 'app', 'api', 'finance', 'dashboard', 'route.ts')))
            .toBe(false);
    });
});
