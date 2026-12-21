'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Button } from '@/components/atoms/Button';
import { FinanceTransactionRow } from './FinanceTransactionRow';
import { FinanceActivityCalendar } from './FinanceActivityCalendar';
import { AppShell } from '@/components/organisms/AppShell';
import { MonthPicker } from '@/components/atoms/MonthPicker';
import {
    AddDoodleIcon,
    NextDoodleIcon,
    PreviousDoodleIcon,
} from '@/components/atoms/DoodleIcons';
import { formatBudgetMoney } from '@/lib/finance/budgets/calculations';
import { FinanceDashboardSummary, FinanceSourceBalance } from '@/lib/types';
import { shiftFinanceMonth } from '@/lib/finance/core/values';
import { daysInMonth } from '@/shared/date';
import { formatCurrencyMYR } from '@/lib/utils';
import { financeTransactionsHref } from '@/lib/finance/transactions/filters';
import { BudgetCycleProgress } from '@/app/finance/budgets/_components/BudgetProgress';

const CHART_COLORS = ['#e76f51', '#2a9d8f', '#457b9d', '#e9c46a', '#8d6e63', '#6d597a'];

function SourceBalanceCards({ balances }: { balances: FinanceSourceBalance[] }) {
    if (!balances.length) return null;
    return (
        <section aria-labelledby="source-balances-heading" className="min-w-0 lg:col-span-2">
            <h2 id="source-balances-heading" className="mb-3 text-base font-bold">Balances today</h2>
            <ul className="grid gap-3 md:grid-cols-3">
                {balances.map(({ source_id, name, start_date, as_of, balance }) => (
                    <li key={source_id} className="flex min-w-0 flex-col items-start gap-3 rounded-lg border border-border-default bg-bg-surface p-4">
                        <h3 className="w-full break-words font-semibold">{name}</h3>
                        <p className="mb-auto w-full break-all text-lg font-bold">{formatBudgetMoney(balance)}</p>
                        {start_date <= as_of ? (
                            <Link className="btn-secondary" aria-label={`View transactions for ${name}`}
                                href={financeTransactionsHref({ sourceId: source_id, dateFrom: start_date, dateTo: as_of })}>
                                View transactions
                            </Link>
                        ) : (
                            <Button variant="secondary" disabled aria-label={`View transactions for ${name}`}>
                                View transactions
                            </Button>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    );
}

interface FinanceDashboardClientProps {
    month: string;
    today: string;
    selectedDate?: string | null;
    summary: FinanceDashboardSummary;
}
export function FinanceDashboardClient({ month, today, selectedDate = null, summary }: FinanceDashboardClientProps) {
    const router = useRouter();
    const dashboardHref = (nextMonth: string, date?: string | null) => {
        const next = new URLSearchParams({ month: nextMonth });
        if (date) next.set('date', date);
        return `/finance?${next.toString()}`;
    };
    const [isPending, startTransition] = useTransition();
    const [expandedCategoryMonth, setExpandedCategoryMonth] = useState<string | null>(null);
    const showAllCategories = expandedCategoryMonth === month;

    const categoryTotals = summary.net_by_category.map((item, index) => ({
        ...item,
        color: CHART_COLORS[index % CHART_COLORS.length],
    }));
    const positiveCategoryTotals = categoryTotals.filter((item) => item.amount > 0);
    const [year, monthNumber] = month.split('-').map(Number);
    const categoryTransactionsHref = (categoryId: string | null) => financeTransactionsHref({
        ...(categoryId ? { categoryId } : { uncategorised: true }),
        dateFrom: `${month}-01`,
        dateTo: `${month}-${daysInMonth(year, monthNumber)}`,
    });

    const openTransactions = (href: string) => router.push(href);
    const openMonth = (nextMonth: string) => {
        if (nextMonth === month) return;
        startTransition(() => {
            router.push(dashboardHref(nextMonth));
        });
    };
    const selectDay = (date: string | null) => {
        startTransition(() => {
            router.push(dashboardHref(month, date), { scroll: false });
        });
    };
    const selectedDayLabel = selectedDate ? new Intl.DateTimeFormat('en-MY', {
        day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
    }).format(new Date(`${selectedDate}T00:00:00Z`)) : null;
    const activateTransactionsLink = (
        event: React.KeyboardEvent<SVGElement>,
        href: string
    ) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        openTransactions(href);
    };

    return (
        <AppShell
            contentClassName="p-5 md:p-8"
            pageTitle="Finance"
            headerClassName="flex-row flex-wrap items-center justify-between gap-2"
            headerAction={<Link href="/finance/add" className="btn-primary"><AddDoodleIcon size={16} className="mr-2" />Add transaction</Link>}
        >
            <div className="mx-auto max-w-7xl" aria-busy={isPending}>
                <div className="flex flex-wrap items-center justify-between border-y border-border-default py-3">
                    <button type="button" title="Previous month" aria-label="Previous month" onClick={() => openMonth(shiftFinanceMonth(month, -1) || month)} className="grid size-10 place-items-center text-text-secondary hover:text-text-primary"><PreviousDoodleIcon size={19} /></button>
                    <MonthPicker value={month} onChange={openMonth} className="max-w-full [&>button]:max-w-full [&>button]:flex-wrap [&>button]:justify-center" />
                    <button type="button" title="Next month" aria-label="Next month" onClick={() => openMonth(shiftFinanceMonth(month, 1) || month)} className="grid size-10 place-items-center text-text-secondary hover:text-text-primary"><NextDoodleIcon size={19} /></button>
                </div>
                <span className="sr-only" role="status" aria-live="polite">
                    {isPending ? 'Loading finance overview...' : ''}
                </span>

                <section aria-labelledby="monthly-summary-heading" className="mt-5 grid grid-cols-1 divide-y divide-border-default border-y border-border-default py-2 text-center sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:py-4">
                    <h2 id="monthly-summary-heading" className="sr-only">Monthly summary</h2>
                    <div className="px-2 py-3 sm:py-0"><p className="text-xs text-text-muted sm:text-sm">Income</p><p className="mt-1 break-words text-sm font-bold text-success sm:text-lg">{formatCurrencyMYR(summary.total_income)}</p></div>
                    <div className="px-2 py-3 sm:py-0"><p className="text-xs text-text-muted sm:text-sm">Spent</p><p className="mt-1 break-words text-sm font-bold text-error sm:text-lg">{formatCurrencyMYR(summary.total_expense)}</p></div>
                    <div className="px-2 py-3 sm:py-0"><p className={`mt-1 break-words text-sm font-bold sm:text-lg ${summary.net_cash_flow < 0 ? 'text-error' : 'text-success'}`}><span className="mb-1 block text-xs font-normal text-text-muted sm:text-sm">Net</span>{formatCurrencyMYR(summary.net_cash_flow)}</p></div>
                </section>

                <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
                    <SourceBalanceCards balances={summary.source_balances ?? []} />
                    <section aria-labelledby="budget-cycles-heading" className="lg:col-span-2">
                        <div className="mb-3 flex items-center justify-between gap-3"><h2 id="budget-cycles-heading" className="text-base font-bold">{month === today.slice(0, 7) ? 'Active budgets' : 'Budget cycles'}</h2>
                            <Link href="/finance/budgets" className="text-sm font-medium underline underline-offset-4">View budgets</Link></div>
                        {(summary.budget_cycles?.length ?? 0) > 0 ? <ul className="grid gap-3 md:grid-cols-3">{summary.budget_cycles!.map((budget) => {
                            const content = <><h3 className="mb-3 break-words font-semibold">{budget.name}</h3><BudgetCycleProgress name={budget.name} cycle={budget.cycle} compact /></>;
                            return <li key={budget.cycle.id} className="min-w-0">{budget.cycle.frozen_at
                                ? <article className="h-full rounded-lg border border-border-default bg-bg-surface p-4">{content}</article>
                                : <Link href={`/finance/budgets?budget=${budget.budget_id}`} className="block h-full rounded-lg border border-border-default bg-bg-surface p-4 hover:bg-bg-hover">{content}</Link>}
                            </li>;
                        })}</ul> : <p className="text-sm text-text-muted">{month === today.slice(0, 7) ? 'No active budgets.' : 'No budget cycles for this month.'}</p>}
                    </section>
                    <FinanceActivityCalendar key={month} month={month} today={today} items={summary.daily_cash_flow} selectedDate={selectedDate} onSelectDate={selectDay} pending={isPending} />
                    <section aria-labelledby="category-net-heading" className="flex min-w-0 flex-col">
                        <h2 id="category-net-heading" className="text-base font-bold">Spending by category</h2>
                        {positiveCategoryTotals.length > 0 ? (
                            <div className="mt-3 h-64 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={positiveCategoryTotals} dataKey="amount" nameKey="label" innerRadius="55%" outerRadius="82%" paddingAngle={2}>
                                            {positiveCategoryTotals.map((item) => {
                                                const href = categoryTransactionsHref(item.category_id);
                                                return <Cell key={item.category_id || 'uncategorised'} fill={item.color} stroke="#4d463b" strokeWidth={1} role="link" tabIndex={0} aria-label={`View ${item.label} transactions`} className="cursor-pointer outline-none focus-visible:stroke-text-primary focus-visible:stroke-[3px]" onClick={() => openTransactions(href)} onKeyDown={(event) => activateTransactionsLink(event, href)} />;
                                            })}
                                        </Pie>
                                        <Tooltip formatter={(value) => formatCurrencyMYR(Number(value))} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        ) : <p className="my-3 text-sm text-text-muted">No positive net spending this month.</p>}
                        <ul id="dashboard-category-list" aria-label="Spending categories" className="max-h-60 space-y-1 overflow-y-auto">{(showAllCategories ? categoryTotals : categoryTotals.slice(0, 5)).map((item) => { const href = categoryTransactionsHref(item.category_id); return <li key={item.category_id || 'uncategorised'}><Link href={href} className="flex min-h-10 flex-wrap items-start justify-between gap-x-3 gap-y-1 rounded-md px-1 py-2 text-sm hover:bg-bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-dark"><span className="flex min-w-0 items-center gap-2"><span aria-hidden="true" className="mt-1 size-2.5 shrink-0" style={{ backgroundColor: item.color }} /><span className="break-words">{item.label}</span></span><span className="ml-auto break-all text-right">{formatCurrencyMYR(item.amount)}</span></Link></li>; })}</ul>
                        {categoryTotals.length > 5 && <Button type="button" variant="ghost" className="mt-2 self-start" aria-expanded={showAllCategories} aria-controls="dashboard-category-list" onClick={() => setExpandedCategoryMonth(showAllCategories ? null : month)}>{showAllCategories ? 'Show fewer' : `View all ${categoryTotals.length} categories`}</Button>}
                    </section>
                </div>

                <section className="mt-6" aria-labelledby="recent-transactions-heading" aria-busy={isPending}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 id="recent-transactions-heading" className="text-base font-bold">{selectedDayLabel ? `Transactions for ${selectedDayLabel}` : 'Recent transactions'}</h2>
                        <div className="flex items-center gap-3">
                            {selectedDate && <Button variant="ghost" type="button" disabled={isPending} onClick={() => selectDay(null)}>Clear day filter</Button>}
                            <Link href={financeTransactionsHref(selectedDate ? { date: selectedDate } : {})} className="text-sm font-semibold text-accent-blue hover:underline">View all</Link>
                        </div>
                    </div>
                    {isPending ? <p className="py-6 text-sm text-text-muted" role="status">Loading transactions…</p> : <ul className="mt-3 divide-y divide-border-default border-y border-border-default">{summary.recent_transactions.map((transaction) => <li key={transaction.id}>
                    <FinanceTransactionRow
                        density="summary"
                        categoryName={transaction.category?.name ?? null}
                        tags={transaction.tags} payeeName={transaction.finance_payee?.name}
                        merchant={transaction.merchant}
                        sourceName={transaction.finance_source?.name}
                        date={transaction.transaction_date}
                        isTransfer={Boolean(transaction.transfer_id)}
                        direction={transaction.direction}
                        formattedAmount={formatCurrencyMYR(transaction.amount)}
                    />
                </li>)}{!summary.recent_transactions.length && <li className="py-10 text-center text-sm text-text-muted">{selectedDate ? 'No transactions for this day.' : 'No transactions this month.'}</li>}</ul>}</section>
            </div>
        </AppShell>
    );
}
