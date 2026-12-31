import ProjectsPage from '@/app/projects/page';
import NewProjectPage from '@/app/projects/new/page';
import EditProjectPage from '@/app/projects/[id]/edit/page';
import LogsPage from '@/app/logs/page';
import { TransferRulesPanel } from '@/app/finance/settings/_components/TransferRulesPanel';
import { FinanceTransactionsClient } from '@/app/finance/transactions/_components/FinanceTransactionsClient';
import { FinanceTransactionEditor } from '@/app/finance/transactions/edit/_components/FinanceTransactionEditor';
import { FinanceSplitEditor } from '@/app/finance/transactions/split/_components/FinanceSplitEditor';
import { SourcesSettingsPanel } from '@/app/finance/settings/_components/SourcesSettingsPanel';
import { TagsSettingsPanel } from '@/app/finance/settings/_components/TagsSettingsPanel';
import { tagTransactions } from './finance-tags-fixture';
import { RulesSettingsPanel } from '@/app/finance/settings/_components/RulesSettingsPanel';
import { AlertDialog } from '@/components/molecules/AlertDialog';
import { createRoot } from 'react-dom/client';
import { FinanceBudgetsClient } from '@/app/finance/budgets/_components/FinanceBudgetsClient';
import { FinanceReferenceDataProvider } from '@/app/finance/_components/FinanceReferenceData';
import type { FinanceBudgetDetail, FinanceBudgetPage, FinanceBudgetSummary, FinanceReviewCandidate, FinanceDashboardBudget, FinanceSourceBalance, FinanceTransaction, FinanceTransactionSplit, FinanceTransactionView } from '@/lib/types';
import { FinanceTransactionEntry } from '@/app/finance/add/_components/FinanceTransactionEntry';
import { FinanceShareTargetProvider } from '@/app/finance/_components/FinanceShareTargetProvider';
import { AlertProvider } from '@/lib/contexts/AlertContext';
import { FinanceDashboardClient } from '@/app/finance/_components/FinanceDashboardClient';
import { dashboardFixture } from '../fixtures/finance-dashboard';
import { dashboardBudgetMonths } from '../fixtures/finance-dashboard-budgets';
import { FinanceReviewClient } from '@/app/finance/review/_components/FinanceReviewClient';
import { reviewCandidates } from '../fixtures/finance-review';

const initial = (window as unknown as { budgetInitial?: { list: FinanceBudgetPage<FinanceBudgetSummary>; detail: FinanceBudgetDetail | null } }).budgetInitial
    ?? { list: { data: [], page: 1, page_size: 20, total: 0 }, detail: null };
const transactions = (window as unknown as { transactionInitial?: FinanceTransactionView[] }).transactionInitial ?? tagTransactions;
const transactionEditInitial = (window as unknown as { transactionEditInitial?: FinanceTransaction }).transactionEditInitial;
const splitInitial = (window as unknown as { splitInitial?: FinanceTransactionSplit }).splitInitial;
const dashboardParams = new URLSearchParams(window.location.search);
const dashboardDate = dashboardParams.get('date');
const dashboardMonth = dashboardParams.get('month') || '2026-09';
const budgetMonthsEnabled = (window as unknown as { dashboardBudgetMonths?: boolean }).dashboardBudgetMonths;
const oneTimeBudgets = (window as unknown as { dashboardOneTimeBudgets?: FinanceDashboardBudget[] }).dashboardOneTimeBudgets ?? [];
const olderDayTransaction = { ...dashboardFixture.recent_transactions[0], id: 'older-transaction', merchant: 'Earlier day cafe', finance_payee: null, transaction_date: '2026-09-17' };
const sourceBalances = (window as unknown as { sourceBalances?: FinanceSourceBalance[] }).sourceBalances;
const dashboardSummary = dashboardDate ? { ...dashboardFixture, recent_transactions: [...dashboardFixture.recent_transactions, olderDayTransaction].filter((item) => item.transaction_date === dashboardDate) } : dashboardFixture;
createRoot(document.getElementById('root')!).render(<FinanceReferenceDataProvider>
    {window.location.pathname === '/projects' ? <ProjectsPage />
        : window.location.pathname === '/projects/new' ? <NewProjectPage />
        : /^\/projects\/[^/]+\/edit$/.test(window.location.pathname) ? <EditProjectPage />
        : window.location.pathname === '/logs'
        ? <AlertProvider><AlertDialog /><LogsPage /></AlertProvider>
        : window.location.pathname === '/finance'
        ? <FinanceDashboardClient month={dashboardMonth} today={budgetMonthsEnabled ? '2026-10-02' : '2026-09-22'} selectedDate={dashboardDate}
            summary={{ ...dashboardSummary, source_balances: sourceBalances,
                budget_cycles: budgetMonthsEnabled ? [...(dashboardBudgetMonths[dashboardMonth] ?? []), ...oneTimeBudgets] : dashboardSummary.budget_cycles }} />
        : window.location.pathname === '/finance/transactions'
        ? <AlertProvider><AlertDialog /><FinanceTransactionsClient initialTransactions={transactions} initialQuery="" /></AlertProvider>
        : window.location.pathname === '/finance/transactions/edit'
        ? <AlertProvider><AlertDialog /><FinanceTransactionEditor canRetry={false} loadError={null} initialSplit={transactionEditInitial?.is_split ? splitInitial : undefined} initialTransaction={transactionEditInitial ?? { ...transactions[0], finance_source: undefined, finance_payee: undefined, category: undefined, user_id: 'test-user', source: 'manual', status: 'confirmed', intake_item_id: null, manual_idempotency_key: null, updated_at: transactions[0].created_at }} /></AlertProvider>
        : window.location.pathname === '/finance/transactions/split'
        ? <AlertProvider><FinanceSplitEditor initialSplit={(window as unknown as { splitInitial?: FinanceTransactionSplit }).splitInitial} /></AlertProvider>
        : window.location.pathname === '/finance/settings' && dashboardParams.get('section') === 'transfers'
        ? <TransferRulesPanel />
        : window.location.pathname === '/finance/settings' && dashboardParams.get('section') === 'sources'
        ? <AlertProvider><AlertDialog /><SourcesSettingsPanel /></AlertProvider>
        : window.location.pathname === '/finance/settings' && dashboardParams.get('section') === 'tags'
        ? <AlertProvider><AlertDialog /><TagsSettingsPanel /></AlertProvider>
        : window.location.pathname === '/finance/settings' && dashboardParams.get('section') === 'rules'
        ? <AlertProvider><AlertDialog /><RulesSettingsPanel /></AlertProvider>
        : window.location.pathname === '/finance/review'
        ? <AlertProvider><AlertDialog /><FinanceReviewClient initialCandidates={(window as unknown as { reviewInitial?: FinanceReviewCandidate[] }).reviewInitial || reviewCandidates} initialFailedIntakes={[]} initialSelectedId="candidate-1" today="2026-09-22" /></AlertProvider>
        : window.location.pathname === '/finance/add'
        ? <AlertProvider><FinanceShareTargetProvider><FinanceTransactionEntry initialMode="screenshot" /></FinanceShareTargetProvider></AlertProvider>
        : <FinanceBudgetsClient initialBudgets={initial.list.data} initialState={initial.detail?.budget.state ?? 'active'} initialDetail={initial.detail} />}
</FinanceReferenceDataProvider>);
