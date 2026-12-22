import { notFound, redirect } from 'next/navigation';
import { FinanceTransactionsClient } from '@/app/finance/transactions/_components/FinanceTransactionsClient';
import { requireFinancePageAccess } from '@/lib/finance/core/pageAccess';
import { getFinanceBudgetDetail } from '@/lib/finance/budgets/service';
import { filterBudgetTransactions } from '@/lib/finance/budgets/ledger';
import { isFinanceServiceError } from '@/lib/finance/core/errors';
import { getFinanceTransactions } from '@/lib/finance/core/service';
import { parseFinanceTransactionListFilters } from '@/lib/finance/transactions/filters';

interface FinanceTransactionsPageProps {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const dynamic = 'force-dynamic';

function toUrlSearchParams(values: Record<string, string | string[] | undefined>) {
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) {
        if (Array.isArray(value)) {
            value.forEach((item) => searchParams.append(key, item));
        } else if (value !== undefined) {
            searchParams.set(key, value);
        }
    }
    return searchParams;
}

async function loadBudgetFilter(userId: string, budgetId: string) {
    try {
        const detail = await getFinanceBudgetDetail(userId, budgetId, {
            transactions_page: 1, transactions_page_size: 1, history_page: 1, history_page_size: 1,
        });
        return detail.budget;
    } catch (error) {
        if (isFinanceServiceError(error) && error.status === 404) notFound();
        throw error;
    }
}

export default async function FinanceTransactionsPage({
    searchParams,
}: FinanceTransactionsPageProps) {
    const session = await requireFinancePageAccess();
    const parsed = parseFinanceTransactionListFilters(
        toUrlSearchParams(await searchParams)
    );

    if ('error' in parsed) {
        redirect('/finance/transactions');
    }

    const { budgetId, ...filters } = parsed.data;
    const budget = budgetId ? await loadBudgetFilter(session.user.id, budgetId) : null;
    const transactions = await getFinanceTransactions(session.user.id, filters);

    return (
        <FinanceTransactionsClient
            initialQuery={parsed.data.query || ''}
            budgetName={budget?.name}
            initialTransactions={budget ? filterBudgetTransactions(budget.configuration, transactions) : transactions}
        />
    );
}
