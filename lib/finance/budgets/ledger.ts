import { addBudgetDays, matchesBudgetFilters } from './calculations';
import { financeTransactionsQuery } from '@/lib/finance/transactions/filters';
import type { FinanceBudgetSettings, FinanceBudgetSummary, FinanceTransactionView } from '@/lib/types';

export function budgetTransactionsQuery(budget: FinanceBudgetSummary) {
    const { configuration: settings, current_cycle: cycle } = budget;
    const { source_ids: sources, category_ids: categories, tag_ids: tags = [], excluded_tag_ids: excluded = [] } = settings;
    const categoryCount = categories.length + Number(settings.include_uncategorised);
    const dimensions = [sources.length, categoryCount, tags.length].filter(Boolean).length;
    const hasDeletedSelection = [settings.sources, settings.categories, settings.tags ?? []]
        .some(items => items.some(item => !item.id));
    // The normal ledger combines single source/category selections and one tag mode with AND.
    const needsBudget = sources.length > 1 || categoryCount > 1 || (tags.length > 0 && excluded.length > 0)
        || (dimensions > 1 && (settings.filter_logic === 'or' || settings.filter_group?.logic === 'or'))
        || hasDeletedSelection;
    return financeTransactionsQuery({
        direction: 'non_transfer',
        dateFrom: cycle?.start_date,
        dateTo: cycle?.end_date ? addBudgetDays(cycle.end_date, -1) : null,
        ...(needsBudget ? { budgetId: budget.id } : {
            sourceId: sources[0],
            categoryId: categories[0],
            uncategorised: settings.include_uncategorised,
            tagIds: tags.length ? tags : excluded,
            tagMode: excluded.length ? 'exclude' : 'include',
        }),
    });
}

export function filterBudgetTransactions(settings: FinanceBudgetSettings, entries: FinanceTransactionView[]) {
    // A deleted selection still occupies its filter card, even if no live IDs remain.
    const ids = (active: string[], selections: FinanceBudgetSettings['sources']) =>
        active.length ? active : selections.map(item => item.original_id);
    const filters = {
        ...settings,
        source_ids: ids(settings.source_ids, settings.sources),
        category_ids: ids(settings.category_ids, settings.categories),
        tag_ids: ids(settings.tag_ids ?? [], settings.tags ?? []),
    };
    return entries.filter(entry => matchesBudgetFilters(
        filters, entry.source_id, entry.category_id, entry.tags?.map(tag => tag.id)
    ));
}
