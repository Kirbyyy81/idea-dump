'use client';

import { useState } from 'react';
import Link from 'next/link';
import { financeLedgerReturnHref, financeTransactionEditorHref } from '@/lib/finance/transactions/filters';
import { budgetTransactionsQuery } from '@/lib/finance/budgets/ledger';
import { FinanceTransactionRow } from '../../_components/FinanceTransactionRow';
import { Archive, ArrowRight, ChevronDown, History, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/atoms/Button';
import { ActionMenu } from '@/components/molecules/ActionMenu';
import { FormDialog } from '@/components/molecules/FormDialog';
import { BudgetProgress } from './BudgetProgress';
import { describeBudgetFilters } from '@/lib/finance/budgets/filterGroups';
import type { FinanceBudgetDetail, FinanceBudgetPage } from '@/lib/types';
import { BUDGET_STATUS_LABELS, formatBudgetDateRange, formatBudgetMoney } from '@/lib/finance/budgets/calculations';

export function BudgetPagination({ page, onPage, label, disabled = false }: { page: FinanceBudgetPage<unknown>; onPage: (page: number) => void; label: string; disabled?: boolean }) {
    if (page.total <= page.page_size && page.page === 1) return null;
    return <nav aria-label={`${label} pagination`} className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
        <Button type="button" variant="ghost" disabled={disabled || page.page === 1} onClick={() => onPage(page.page - 1)} aria-label={`Previous ${label.toLowerCase()} page`}>Previous</Button>
        <span>Page {page.page} of {Math.max(1, Math.ceil(page.total / page.page_size))}</span>
        <Button type="button" variant="ghost" disabled={disabled || page.page * page.page_size >= page.total} onClick={() => onPage(page.page + 1)} aria-label={`Next ${label.toLowerCase()} page`}>Next</Button>
    </nav>;
}

export function BudgetDetails({ detail, onEdit, onArchive, onRestore, onDelete, onHistoryPage, onTransactionsPage, busy, loadError = '' }: {
    detail: FinanceBudgetDetail; onEdit: () => void; onArchive: () => void; onRestore: () => void; onDelete: () => void;
    onHistoryPage: (page: number) => void; onTransactionsPage: (page: number) => void; busy: boolean; loadError?: string;
}) {
    const [showHistory, setShowHistory] = useState(false);
    const { budget, history, transactions } = detail;
    const configuration = budget.configuration;
    const ledgerQuery = budget.state === 'active' ? budgetTransactionsQuery(budget) : '';
    const labels = (items: typeof configuration.sources) => items.map((item) => `${item.name}${item.id === null ? ' (deleted)' : item.is_archived ? ' (archived)' : ''}`);
    const sources = labels(configuration.sources);
    const categories = [...labels(configuration.categories), ...(configuration.include_uncategorised ? ['Uncategorised'] : [])];
    const filters = describeBudgetFilters(configuration, {
        source: sources, category: categories, tag: labels(configuration.tags ?? []),
    }, labels(configuration.excluded_tags ?? []));
    const configurationRows = [
        ['Budget total', formatBudgetMoney(configuration.amount)],
        ['Schedule', configuration.cycle_type === 'one_time' ? 'One-time, no dates' : `${configuration.cycle_type === 'custom' ? `Every ${configuration.custom_days} days` : configuration.cycle_type === 'monthly' ? `Monthly on day ${configuration.anchor_day}` : 'Every 7 days'} (${configuration.time_zone})`],
    ];
    return <section aria-label={`${budget.name} details`} className="min-w-0 rounded-lg border border-border-default bg-bg-surface p-4 sm:p-5" aria-busy={busy}>
        <div className="mb-4 flex items-start justify-between gap-3"><h2 className="min-w-0 break-words text-lg font-bold">{budget.name}</h2>
            <div className="flex shrink-0 gap-2">
                {budget.state === 'archived' && <Button variant="secondary" onClick={onRestore} disabled={busy}>Restore</Button>}
                <ActionMenu label="Budget actions" disabled={busy} items={[
                    ...(budget.state === 'archived' ? [] : [
                        { label: 'Edit', icon: <Pencil size={16} aria-hidden="true" />, onSelect: onEdit },
                        { label: 'Archive', icon: <Archive size={16} aria-hidden="true" />, onSelect: onArchive },
                    ]),
                    { label: 'Cycle history', icon: <History size={16} aria-hidden="true" />, onSelect: () => setShowHistory(true) },
                    { label: 'Delete budget', icon: <Trash2 size={16} className="text-error" aria-hidden="true" />, onSelect: onDelete },
                ]} />
            </div></div>
        <BudgetProgress budget={budget} />
        <table className="mt-5 w-full table-fixed border-y border-border-default text-left text-xs">
            <caption className="sr-only">Budget configuration</caption>
            <tbody className="divide-y divide-border-default">{configurationRows.map(([heading, value]) => <tr key={heading}>
                <th scope="row" className="w-28 py-3 pr-3 align-top font-semibold sm:w-32">{heading}</th>
                <td className="break-words py-3 align-top text-text-secondary">{value}</td>
            </tr>)}
                {filters !== 'All transactions' && <tr>
                    <th scope="row" className="w-28 py-3 pr-3 align-top font-semibold sm:w-32">Filters</th>
                    <td className="break-words py-3 align-top text-text-secondary">{filters}</td>
                </tr>}
            </tbody>
        </table>
        {budget.state === 'active' && <div className="relative mt-6 [container-type:inline-size]">
            <Link href={financeLedgerReturnHref(ledgerQuery)} className="btn-ghost gap-1 px-2 [@container_(min-width:250px)]:absolute [@container_(min-width:250px)]:right-0 [@container_(min-width:250px)]:top-0" aria-label="View all transactions">
                View all <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <details key={budget.id} className="group">
                <summary className="flex min-h-11 [@container_(min-width:250px)]:mr-24 cursor-pointer list-none items-center justify-between gap-3 rounded-md px-3 py-2 font-semibold outline-none hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent-rose [&::-webkit-details-marker]:hidden">
                    <h3 className="min-w-0 break-words">Transactions</h3><ChevronDown size={18} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <ul className="mt-2 divide-y divide-border-default">{transactions.data.map((item) => <li key={item.id}>
                    <FinanceTransactionRow
                        density="compact"
                        href={financeTransactionEditorHref(item.split_payment_id ?? item.id, ledgerQuery)}
                        merchant={item.merchant}
                        sourceName={item.source_name}
                        categoryName={item.category_name}
                        date={item.transaction_date}
                        direction={item.direction}
                        formattedAmount={formatBudgetMoney(item.amount)}
                    /></li>)}</ul>
                {transactions.data.length === 0 && <p className="mt-3 text-sm text-text-muted">{configuration.cycle_type === 'one_time' ? 'No matching transactions.' : 'No matching transactions this cycle.'}</p>}
                <BudgetPagination page={transactions} onPage={onTransactionsPage} label="Transactions" disabled={busy} />
            </details>
        </div>}
        {showHistory && <FormDialog title="Cycle history" onClose={() => setShowHistory(false)} busy={busy}>
            {loadError && <p role="alert" className="mb-3 text-sm text-error">{loadError}</p>}
            {history.data.length === 0 && <p className="mt-3 text-sm text-text-muted">Completed cycles will appear here.</p>}
            {history.data.map((cycle) => <article key={cycle.id} className="mt-3 rounded-md border border-border-default p-3">
                <h3 className="text-sm font-medium">{formatBudgetDateRange(cycle.start_date, cycle.end_date)}
                    <span className="mt-1 block text-xs font-normal text-text-secondary">{cycle.start_date === null ? cycle.close_reason === 'archived' ? 'Archived' : 'Previous settings' : cycle.state === 'partial' ? 'Partial cycle' : 'Completed cycle'} · {BUDGET_STATUS_LABELS[cycle.metrics.status]} · {formatBudgetMoney(cycle.metrics.net_spending)} net spent</span></h3>
                <p className="mt-2 text-xs text-text-muted">Budget {formatBudgetMoney(cycle.metrics.amount)} · {Number(cycle.metrics.usage_percentage).toLocaleString('en-MY', { maximumFractionDigits: 1 })}% used</p>
                <p className="mt-1 text-xs text-text-muted">{cycle.metrics.status === 'over_budget' ? `${formatBudgetMoney(cycle.metrics.over_amount)} over` : `${formatBudgetMoney(cycle.metrics.remaining)} remaining`}</p>
            </article>)}
            <BudgetPagination page={history} onPage={onHistoryPage} label="History" disabled={busy} />
        </FormDialog>}
    </section>;
}
