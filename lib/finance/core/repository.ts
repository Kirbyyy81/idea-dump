import type { FinancePayeeCategoryUpdate, FinanceScreenshotReviewInput } from '@/lib/types';
import type { FinanceSourceCreateInput } from '@/lib/finance/core/schemas';
import type { FinanceTransactionFilters } from '@/lib/finance/transactions/filters';
import type { FinanceTagFilter } from '@/lib/finance/tagValues';
import { createAdminClient } from '@/lib/supabase/admin';
import { FinanceCategory, FinanceSplitAllocation, FinanceLinkChanges, FinanceSource, FinanceTransaction } from '@/lib/types';

const FINANCE_TRANSFER_SELECT = 'transfer_id, transfer:finance_internal_transfers!finance_transactions_transfer_fkey(id,created_at,outgoing_transaction_id,incoming_transaction_id,outgoing_source:dim_finance_sources!finance_internal_transfers_outgoing_source_fkey(id,name),incoming_source:dim_finance_sources!finance_internal_transfers_incoming_source_fkey(id,name))';

export const FINANCE_TRANSACTION_VIEW_SELECT = [
    'id, source_id, category_id, direction, amount, currency, foreign_amount::text, foreign_currency, merchant, payee_id',
    'reference_number, transaction_date, notes, created_at',
    FINANCE_TRANSFER_SELECT,
    'finance_source:dim_finance_sources(id,name)',
    'tag_links:finance_transaction_tags(tag:dim_finance_tags(id,name,is_archived))',
    'category:dim_finance_categories(id,name,is_archived)',
    'finance_payee:dim_finance_payees(id,name)',
].join(', ');
const FINANCE_TRANSACTION_REPLAY_SELECT = [
    'id, source_id, category_id, direction, amount, currency, foreign_amount::text, foreign_currency, merchant, payee_id',
    'reference_number, transaction_date, notes, source, status, created_at',
    FINANCE_TRANSFER_SELECT,
    'finance_source:dim_finance_sources(id,name)',
    'tag_links:finance_transaction_tags(tag:dim_finance_tags(id,name,is_archived))',
    'category:dim_finance_categories(id,name,is_archived)',
    'finance_payee:dim_finance_payees(id,name)',
].join(', ');
const FINANCE_TRANSACTION_INTERNAL_SELECT =
    'id, source_id, category_id, direction, amount, currency, foreign_amount::text, foreign_currency, merchant, payee_id, reference_number, transaction_date, notes, source, status, is_split';
const FINANCE_LEDGER_SELECT = 'id, source_id, category_id, direction, amount, currency, foreign_amount::text, foreign_currency, merchant, payee_id, reference_number, transaction_date, notes, created_at, transfer_id, transfer, finance_source, tags, category, finance_payee, split_payment_id';
const FINANCE_DASHBOARD_RECENT_SELECT = 'id, direction, amount, merchant, transaction_date, transfer_id, transfer, tags, category, finance_source, finance_payee, split_payment_id';
export const FINANCE_REVIEW_DUPLICATE_SELECT = [
    'id, source_id, category_id, direction, amount, currency, merchant, transaction_date, reference_number, notes, updated_at',
    'category:dim_finance_categories(name)',
    'finance_source:dim_finance_sources(name)',
    'finance_payee:dim_finance_payees(name)',
].join(', ');
const FINANCE_RULE_SELECT = [
    'id, name, match_type, pattern, category_id, source_id, direction, priority, is_active',
    'source, auto_created_at, learning_evidence_count, created_at, screenshot_markers, merchant_name, distinct_references',
    'finance_source:dim_finance_sources(name)',
    'category:dim_finance_categories(name)',
].join(', ');
const FINANCE_RULE_INTERNAL_SELECT =
    'id, source_id, category_id, direction, is_active, source, match_type, pattern, screenshot_markers, merchant_name, distinct_references';
const FINANCE_REVIEW_QUEUE_SELECT = [
    'id, payload, confidence, duplicate_outcome, duplicate_signals, duplicate_explanation',
    'intake:finance_intake_items(source,ocr_text,ocr_raw_text,ocr_normalized_text,ocr_confidence,normalizer_version,notification:finance_notification_events(title,body,subtext,source_package,posted_at,date_provenance))',
].join(', ');
const FINANCE_REVIEW_INTERNAL_SELECT = [
    'id, intake_item_id, payload, status, matched_rule_id',
    'intake:finance_intake_items(source,ocr_text,ocr_normalized_text,original_filename,ocr_text_hash,receipt_processing)',
].join(', ');

export async function listFinanceCategories(userId: string) {
    return createAdminClient()
        .from('dim_finance_categories')
        .select('id, name, is_archived')
        .eq('user_id', userId)
        .order('is_archived')
        .order('name');
}

export async function listActiveFinanceCategoryReferences(userId: string) {
    return createAdminClient()
        .from('dim_finance_categories')
        .select('id, name')
        .eq('user_id', userId)
        .eq('is_archived', false)
        .order('name');
}

export async function getOwnedFinanceCategory(userId: string, categoryId: string) {
    const { data, error } = await createAdminClient()
        .from('dim_finance_categories')
        .select('id, is_archived')
        .eq('id', categoryId)
        .eq('user_id', userId)
        .maybeSingle();
    if (error) throw error;
    return data as FinanceCategory | null;
}

export async function createFinanceCategory(
    userId: string,
    input: { name: string }
) {
    return createAdminClient()
        .from('dim_finance_categories')
        .insert({ user_id: userId, ...input })
        .select('id, name, is_archived')
        .single();
}

export async function setFinanceCategoryArchived(
    userId: string,
    categoryId: string,
    isArchived: boolean
) {
    return createAdminClient().rpc('finance_set_category_archived', {
        p_user_id: userId,
        p_category_id: categoryId,
        p_is_archived: isArchived,
    }).single();
}

export async function updateFinanceCategory(
    userId: string,
    categoryId: string,
    updates: Record<string, unknown>
) {
    return createAdminClient()
        .from('dim_finance_categories')
        .update(updates)
        .eq('id', categoryId)
        .eq('user_id', userId)
        .select('id, name, is_archived')
        .single();
}

export async function deleteFinanceCategory(userId: string, categoryId: string) {
    return createAdminClient().rpc('finance_delete_category', {
        p_user_id: userId,
        p_category_id: categoryId,
    });
}

const SOURCE_DETAILS = 'id, name, filename_aliases, ocr_aliases, is_archived, balance_tracking_start_date';

export async function listFinanceSourceBalances(userId: string) {
    return createAdminClient().rpc('finance_source_balances', { p_user_id: userId });
}

export async function listFinanceSources(userId: string) {
    return createAdminClient()
        .from('dim_finance_sources')
        .select(SOURCE_DETAILS)
        .eq('user_id', userId)
        .order('is_archived')
        .order('name');
}

export async function listActiveFinanceSourceReferences(userId: string) {
    return createAdminClient()
        .from('dim_finance_sources')
        .select('id, name')
        .eq('user_id', userId)
        .eq('is_archived', false)
        .order('name');
}

export async function getOwnedFinanceSource(userId: string, sourceId: string) {
    const { data, error } = await createAdminClient()
        .from('dim_finance_sources')
        .select('id, is_archived')
        .eq('id', sourceId)
        .eq('user_id', userId)
        .maybeSingle();
    if (error) throw error;
    return data as FinanceSource | null;
}

export async function listActiveFinanceSources(userId: string) {
    return createAdminClient()
        .from('dim_finance_sources')
        .select('id, name, filename_aliases, ocr_aliases, is_archived')
        .eq('user_id', userId)
        .eq('is_archived', false);
}

export async function listRuntimeFinanceSourceTemplates(userId: string) {
    return createAdminClient()
        .from('finance_parser_templates')
        .select([
            'id, user_id, target_source_id, scope_source_id, scope_receipt_format, field_name, template_type, configuration',
            'algorithm_version, template_version, status, evidence_count, contradiction_count',
            'evaluation_count, precision, coverage, predecessor_template_id, status_reason',
            'created_at, evaluated_at, activated_at, disabled_at, updated_at',
        ].join(', '))
        .eq('user_id', userId)
        .eq('field_name', 'source_id')
        .in('status', ['active', 'shadow'])
        .eq('algorithm_version', 2)
        .order('status')
        .order('activated_at')
        .order('id')
        .limit(40);
}

export async function getScreenshotReviewSuggestions(input: FinanceScreenshotReviewInput): Promise<unknown> {
    const { data, error } = await createAdminClient().rpc('finance_screenshot_review_suggestions', input);
    return error ? null : data;
}

export async function listRuntimeFinanceFieldTemplates(userId: string) {
    return createAdminClient()
        .from('finance_parser_templates')
        .select([
            'id, user_id, target_source_id, scope_source_id, scope_receipt_format, field_name, template_type, configuration',
            'algorithm_version, template_version, status, evidence_count, contradiction_count',
            'evaluation_count, precision, coverage, predecessor_template_id, status_reason',
            'created_at, evaluated_at, activated_at, disabled_at, updated_at',
        ].join(', '))
        .eq('user_id', userId)
        .in('field_name', ['reference_number', 'merchant', 'transaction_date', 'direction', 'payee_name', 'notes', 'recipient_reference'])
        .in('status', ['active', 'shadow'])
        .in('algorithm_version', [2, 3, 4])
        .order('status')
        .order('activated_at')
        .order('id')
        .limit(1000);
}

export async function createFinanceSource(
    userId: string,
    input: FinanceSourceCreateInput
) {
    return createAdminClient()
        .from('dim_finance_sources')
        .insert({ user_id: userId, ...input })
        .select(SOURCE_DETAILS)
        .single();
}

export async function setFinanceSourceArchived(userId: string, sourceId: string, isArchived: boolean) {
    return createAdminClient().rpc('finance_set_source_archived', {
        p_user_id: userId,
        p_source_id: sourceId,
        p_is_archived: isArchived,
    }).single();
}

export async function updateFinanceSource(
    userId: string,
    sourceId: string,
    updates: Record<string, unknown>
) {
    return createAdminClient()
        .from('dim_finance_sources')
        .update(updates)
        .eq('id', sourceId)
        .eq('user_id', userId)
        .select(SOURCE_DETAILS)
        .maybeSingle();
}

export async function deleteFinanceSource(userId: string, sourceId: string) {
    return createAdminClient().rpc('finance_delete_source', {
        p_user_id: userId,
        p_source_id: sourceId,
    });
}

export async function listFinanceRules(userId: string) {
    return createAdminClient()
        .from('finance_rules')
        .select(FINANCE_RULE_SELECT)
        .eq('user_id', userId)
        .order('is_active', { ascending: false })
        .order('priority')
        .order('created_at', { ascending: false });
}

export async function getFinanceLearningSummary(userId: string) {
    return createAdminClient().rpc('finance_learning_summary_v1', {
        p_user_id: userId,
    });
}

export async function listFinanceShadowRules(userId: string) {
    return createAdminClient()
        .from('finance_parser_templates')
        .select([
            'id, target_source_id, scope_source_id, field_name, template_type',
            'algorithm_version, template_version, evidence_count, evaluation_count',
            'contradiction_count, precision, coverage, shadow_started_at, evaluated_at',
        ].join(', '), { count: 'exact' })
        .eq('user_id', userId)
        .eq('status', 'shadow')
        .order('shadow_started_at', { ascending: false, nullsFirst: false })
        .order('id')
        .limit(100);
}

export async function listFinanceShadowRuleSources(userId: string, sourceIds: string[]) {
    return createAdminClient()
        .from('dim_finance_sources')
        .select('id, name')
        .eq('user_id', userId)
        .in('id', sourceIds);
}

export async function listActiveFinanceRules(userId: string, intake: 'notification' | 'screenshot' = 'notification') {
    const query = createAdminClient()
        .from('finance_rules')
        .select('id, name, match_type, pattern, category_id, source_id, direction, priority, is_active, source, auto_created_at, created_at, screenshot_markers, merchant_name, distinct_references')
        .eq('user_id', userId)
        .eq('is_active', true);
    return intake === 'screenshot' ? query.in('source', ['manual', 'screenshot']) : query.eq('source', 'manual');
}

export async function listActiveFinancePayees(userId: string) {
    return createAdminClient()
        .from('dim_finance_payees')
        .select('id, name, normalized_name, is_archived')
        .eq('user_id', userId)
        .eq('is_archived', false)
        .order('name');
}

export async function findFinanceRule(userId: string, ruleId: string, select = FINANCE_RULE_INTERNAL_SELECT) {
    return createAdminClient()
        .from('finance_rules')
        .select(select)
        .eq('id', ruleId)
        .eq('user_id', userId)
        .maybeSingle();
}

export async function createFinanceRule(userId: string, input: Record<string, unknown>) {
    return createAdminClient()
        .from('finance_rules')
        .insert({ user_id: userId, ...input })
        .select(FINANCE_RULE_SELECT)
        .single();
}

export async function updateFinanceRule(userId: string, ruleId: string, updates: Record<string, unknown>) {
    return createAdminClient()
        .from('finance_rules')
        .update(updates)
        .eq('id', ruleId)
        .eq('user_id', userId)
        .select(FINANCE_RULE_SELECT)
        .single();
}

export async function deleteFinanceRule(userId: string, ruleId: string) {
    return createAdminClient()
        .from('finance_rules')
        .delete()
        .eq('id', ruleId)
        .eq('user_id', userId);
}

function financeLedgerQuery(admin: ReturnType<typeof createAdminClient>, userId: string, tags: FinanceTagFilter) {
    return tags.tagIds?.length
        ? admin.rpc('finance_tagged_ledger_entries', { p_user_id: userId, p_tag_ids: tags.tagIds, p_mode: tags.tagMode || 'include' })
        : admin.from('finance_ledger_entries');
}

export async function listFinanceTransactions(
    userId: string,
    options: FinanceTagFilter & {
        status: string;
        sourceId: string | null;
        query: string | null;
        categoryId: string | null;
        date: string | null;
        dateFrom: string | null;
        dateTo: string | null;
        direction: FinanceTransactionFilters['direction'];
        uncategorised: boolean;
        pageSize: number;
    }
) {
    const transactions: FinanceTransaction[] = [];
    const admin = createAdminClient();
    let matchingPayeeIds: string[] = [];
    if (options.query) {
        const { data, error } = await admin
            .from('dim_finance_payees')
            .select('id')
            .eq('user_id', userId)
            .ilike('name', `%${options.query}%`)
            .limit(100);
        if (error) throw error;
        matchingPayeeIds = (data || []).map((payee) => payee.id);
    }
    for (let from = 0; ; from += options.pageSize) {
        let query = financeLedgerQuery(admin, userId, options)
            .select(FINANCE_LEDGER_SELECT)
            .eq('user_id', userId)
            .eq('status', options.status)
            .order('transaction_date', { ascending: false })
            .order('created_at', { ascending: false })
            .order('id', { ascending: true })
            .range(from, from + options.pageSize - 1);
        if (options.sourceId) query = query.eq('source_id', options.sourceId);
        if (options.categoryId) query = query.eq('category_id', options.categoryId);
        else if (options.uncategorised) query = query.is('category_id', null);
        if (options.date) query = query.eq('transaction_date', options.date);
        else {
            if (options.dateFrom) query = query.gte('transaction_date', options.dateFrom);
            if (options.dateTo) query = query.lte('transaction_date', options.dateTo);
        }
        if (options.direction === 'transfer') query = query.not('transfer_id', 'is', null);
        else if (options.direction === 'non_transfer') query = query.is('transfer_id', null);
        else if (options.direction) query = query.eq('direction', options.direction).is('transfer_id', null);
        if (options.query) {
            const filters = [
                `merchant.ilike.%${options.query}%`,
                `reference_number.ilike.%${options.query}%`,
                `notes.ilike.%${options.query}%`,
            ];
            if (matchingPayeeIds.length > 0) {
                filters.push(`payee_id.in.(${matchingPayeeIds.join(',')})`);
            }
            query = query.or(filters.join(','));
        }
        const { data, error } = await query;
        if (error) throw error;
        const page = (data || []) as unknown as FinanceTransaction[];
        transactions.push(...page);
        if (page.length < options.pageSize) break;
    }
    return transactions;
}

export async function getManualFinanceTransactionByIdempotencyKey(userId: string, idempotencyKey: string) {
    return createAdminClient()
        .from('finance_transactions')
        .select(FINANCE_TRANSACTION_REPLAY_SELECT)
        .eq('user_id', userId)
        .eq('manual_idempotency_key', idempotencyKey)
        .maybeSingle();
}

export async function createManualFinanceTransaction(userId: string, input: Record<string, unknown>) {
    if (input.p_tag_ids !== undefined || input.p_foreign_amount !== undefined) return createAdminClient().rpc('finance_save_tagged_transaction', { p_user_id: userId, p_input: input }).single();
    return createAdminClient().rpc('finance_create_manual_transaction_v2', {
        p_user_id: userId,
        ...input,
    }).single();
}

export async function findFinanceTransaction(userId: string, transactionId: string, select = FINANCE_TRANSACTION_INTERNAL_SELECT) {
    return createAdminClient()
        .from('finance_transactions')
        .select(select)
        .eq('id', transactionId)
        .eq('user_id', userId)
        .maybeSingle();
}

export async function updateFinanceTransaction(
    userId: string,
    transactionId: string,
    input: Record<string, unknown>,
    split?: { version: string; parts: FinanceSplitAllocation[] }
) {
    if (split) return createAdminClient().rpc('finance_update_split_transaction', { p_user_id: userId, p_payment_id: transactionId, p_version: split.version, p_input: input, p_parts: split.parts });
    if (input.p_tag_ids !== undefined || input.p_foreign_amount !== undefined) return createAdminClient().rpc('finance_save_tagged_transaction', { p_user_id: userId, p_transaction_id: transactionId, p_input: input });
    return createAdminClient().rpc('finance_update_transaction_v3', {
        p_user_id: userId,
        p_transaction_id: transactionId,
        ...input,
    });
}

export function autoConfirmFinanceScreenshot(userId: string, candidateId: string) {
    return createAdminClient().rpc('finance_auto_confirm_screenshot', {
        p_user_id: userId, p_candidate_id: candidateId,
    });
}

export function financePayeeCategorySettings(userId: string, input?: FinancePayeeCategoryUpdate) {
    return createAdminClient().rpc('finance_payee_category_settings', {
        p_user_id: userId, p_payee_id: input?.payee_id ?? null,
        p_direction: input?.direction ?? null, p_category_id: input?.category_id ?? null,
    });
}

export function financeCategoryMemorySettings(userId: string, input: {
    action: 'list' | 'set' | 'forget'; id?: string; categoryId?: string | null; active?: boolean;
}) {
    return createAdminClient().rpc('finance_category_memory_settings', {
        p_user_id: userId, p_action: input.action, p_id: input.id ?? null,
        p_category_id: input.categoryId ?? null, p_active: input.active ?? null,
    });
}

export async function deleteFinanceTransaction(userId: string, transactionId: string) {
    return createAdminClient().rpc('finance_delete_transaction', {
        p_user_id: userId,
        p_transaction_id: transactionId,
    });
}

export async function listFinanceDashboardMonthTransactions(
    userId: string,
    monthStart: string,
    nextMonthStart: string,
    pageSize: number,
    tags: FinanceTagFilter = {}
) {
    const rows: unknown[] = [];
    const admin = createAdminClient();
    for (let from = 0; ; from += pageSize) {
        const { data, error } = await financeLedgerQuery(admin, userId, tags)
            .select('amount, direction, transaction_date, category_id, transfer_id, category')
            .is('transfer_id', null)
            .eq('user_id', userId)
            .eq('status', 'confirmed')
            .gte('transaction_date', monthStart)
            .lt('transaction_date', nextMonthStart)
            .order('id', { ascending: true })
            .range(from, from + pageSize - 1);
        if (error) throw error;
        const page = (data || []) as unknown as unknown[];
        rows.push(...page);
        if (page.length < pageSize) break;
    }
    return rows;
}

export async function listFinanceDashboardRecentTransactions(
    userId: string,
    monthStart: string,
    nextMonthStart: string,
    selectedDate: string | null = null,
    tags: FinanceTagFilter = {}
) {
    const admin = createAdminClient();
    const query = financeLedgerQuery(admin, userId, tags)
        .select(FINANCE_DASHBOARD_RECENT_SELECT)
        .eq('user_id', userId)
        .eq('status', 'confirmed')
        .gte('transaction_date', monthStart)
        .lt('transaction_date', nextMonthStart)
        .order('transaction_date', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
        .limit(6);
    if (selectedDate) query.eq('transaction_date', selectedDate);
    return query;
}

export async function listFinanceReviewQueue(userId: string) {
    const admin = createAdminClient();
    const [candidateResult, failedResult] = await Promise.all([
        admin
            .from('finance_candidate_transactions')
            .select(FINANCE_REVIEW_QUEUE_SELECT)
            .eq('user_id', userId)
            .eq('status', 'pending')
            .order('created_at', { ascending: false }),
        admin
            .from('finance_intake_items')
            .select('id, original_filename, processing_attempt_count, failure_code, failure_stage, error_message')
            .eq('user_id', userId)
            .eq('status', 'failed')
            .or('failure_code.is.null,failure_code.neq.share_batch_replaced')
            .order('updated_at', { ascending: false }),
    ]);
    if (candidateResult.error) throw candidateResult.error;
    if (failedResult.error) throw failedResult.error;
    return { candidates: candidateResult.data || [], failedIntakes: failedResult.data || [] };
}

export async function listFinanceReviewDuplicateTransactionsByIds(userId: string, transactionIds: string[]) {
    if (!transactionIds.length) return [];
    const { data, error } = await createAdminClient()
        .from('finance_transactions')
        .select(FINANCE_REVIEW_DUPLICATE_SELECT)
        .eq('user_id', userId)
        .in('id', transactionIds);
    if (error) throw error;
    return data || [];
}

export async function findFinanceReviewCandidate(userId: string, candidateId: string) {
    return createAdminClient()
        .from('finance_candidate_transactions')
        .select(FINANCE_REVIEW_INTERNAL_SELECT)
        .eq('id', candidateId)
        .eq('user_id', userId)
        .maybeSingle();
}

export async function rejectFinanceReviewCandidate(userId: string, candidateId: string) {
    return createAdminClient().rpc('finance_reject_candidate', {
        p_user_id: userId,
        p_candidate_id: candidateId,
    });
}

export async function markFinanceReviewCandidateDuplicate(
    userId: string,
    candidateId: string,
    matchedTransactionId: string
) {
    return createAdminClient().rpc('finance_mark_candidate_duplicate', {
        p_user_id: userId,
        p_candidate_id: candidateId,
        p_matched_transaction_id: matchedTransactionId,
    });
}

export async function linkFinanceReviewCandidate(
    userId: string, candidateId: string, transactionId: string,
    expectedUpdatedAt: string, changes: FinanceLinkChanges
) {
    return createAdminClient().rpc('finance_link_candidate_v1', {
        p_user_id: userId, p_candidate_id: candidateId, p_matched_transaction_id: transactionId,
        p_expected_updated_at: expectedUpdatedAt, p_changes: changes,
    });
}

export async function updateFinanceIntakeSourceEvidence(
    userId: string,
    intakeId: string,
    sourceId: string | null,
    sourceDetectionSignals: unknown
) {
    return createAdminClient()
        .from('finance_intake_items')
        .update({
            detected_source_id: sourceId,
            source_detection_signals: sourceDetectionSignals,
            updated_at: new Date().toISOString(),
        })
        .eq('id', intakeId)
        .eq('user_id', userId);
}

export async function updateFinanceReviewCandidate(
    userId: string,
    candidateId: string,
    updates: Record<string, unknown>
) {
    return createAdminClient()
        .from('finance_candidate_transactions')
        .update(updates)
        .eq('id', candidateId)
        .eq('user_id', userId)
        .eq('status', 'pending')
        .select(FINANCE_REVIEW_QUEUE_SELECT)
        .single();
}

export async function updateFinanceReviewDuplicateAssessment(
    userId: string,
    candidateId: string,
    updates: Record<string, unknown>
) {
    return createAdminClient()
        .from('finance_candidate_transactions')
        .update(updates)
        .eq('id', candidateId)
        .eq('user_id', userId)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle();
}

export async function confirmFinanceReviewCandidate(
    params: Record<string, unknown>
) {
    if (params.p_foreign_amount !== undefined) {
        const { p_user_id, p_candidate_id, ...p_confirmation } = params;
        return createAdminClient().rpc('finance_confirm_review_with_foreign', { p_user_id, p_candidate_id, p_confirmation });
    }
    return createAdminClient().rpc('finance_confirm_candidate_v3', params);
}

export async function prepareFinanceShareBatch(userId: string, requestId: string, files: unknown[]) {
    return createAdminClient().rpc('finance_prepare_share_batch_v1', {
        p_user_id: userId,
        p_request_id: requestId,
        p_files: files,
    });
}

export async function createFinanceShareUploadUrl(storagePath: string) {
    return createAdminClient().storage
        .from('finance-share-batches')
        .createSignedUploadUrl(storagePath, { upsert: true });
}

export async function getFinanceShareUploadReservation(
    userId: string,
    reservationId: string,
    batchId: string
) {
    return createAdminClient().rpc('finance_get_share_upload_reservation_v1', {
        p_user_id: userId,
        p_reservation_id: reservationId,
        p_batch_id: batchId,
    });
}

export async function getFinanceShareObjectInfo(storagePath: string) {
    return createAdminClient().storage.from('finance-share-batches').info(storagePath);
}

export async function commitFinanceShareBatch(
    userId: string,
    reservationId: string,
    batchId: string,
    verifiedItemIds: string[],
    processingVersion: number
) {
    return createAdminClient().rpc('finance_commit_share_batch_v1', {
        p_user_id: userId,
        p_reservation_id: reservationId,
        p_batch_id: batchId,
        p_verified_item_ids: verifiedItemIds,
        p_processing_version: processingVersion,
    });
}

export async function getOwnedActiveFinanceShareBatches(userId: string) {
    const { data, error } = await createAdminClient().rpc('finance_get_share_queue_v1', {
        p_user_id: userId,
    });
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error('Invalid Finance queue');
    return data as unknown[];
}

export async function hasFinanceShareCommit(userId: string, batchId: string, reservationId: string) {
    const { data, error } = await createAdminClient().rpc('finance_share_commit_exists_v1', {
        p_user_id: userId,
        p_batch_id: batchId,
        p_reservation_id: reservationId,
    });
    if (error) throw error;
    return data === true;
}

function financeDateWithOffset(value: string, offset: number) {
    const date = new Date(`${value}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
}

export async function listFinanceDuplicateCandidates(input: {
    userId: string;
    intakeId?: string | null;
    ocrTextHash?: string | null;
    amount: number | null;
    currency: string;
    transactionDate: string | null;
    sourceId: string | null;
    referenceNumber: string | null;
    referenceKey: string;
}) {
    const admin = createAdminClient();
    const select = 'id, intake_item_id, amount, currency, merchant, reference_number, transaction_date, source_id, direction';
    const fieldQuery = input.amount !== null && input.transactionDate
        ? admin
            .from('finance_transactions')
            .select(select)
            .eq('user_id', input.userId)
            .eq('status', 'confirmed')
            .eq('currency', input.currency)
            .eq('amount', input.amount)
            .gte('transaction_date', financeDateWithOffset(input.transactionDate, -1))
            .lte('transaction_date', financeDateWithOffset(input.transactionDate, 1))
            .limit(100)
        : Promise.resolve({ data: [], error: null });
    const referenceQuery = input.referenceKey && input.sourceId
        ? admin
            .from('finance_transactions')
            .select(select)
            .eq('user_id', input.userId)
            .eq('status', 'confirmed')
            .eq('currency', input.currency)
            .eq('source_id', input.sourceId)
            .eq('reference_number', input.referenceKey)
            .limit(20)
        : Promise.resolve({ data: [], error: null });
    const [fieldResult, referenceResult] = await Promise.all([fieldQuery, referenceQuery]);
    if (fieldResult.error) throw fieldResult.error;
    if (referenceResult.error) throw referenceResult.error;
    const transactions = [...(fieldResult.data || []), ...(referenceResult.data || [])];
    const textHashTransactionIds = new Set<string>();
    if (input.ocrTextHash) {
        let textHashQuery = admin
            .from('finance_transactions')
            .select(`${select}, intake:finance_intake_items!inner(ocr_text_hash)`)
            .eq('user_id', input.userId)
            .eq('status', 'confirmed')
            .eq('intake.ocr_text_hash', input.ocrTextHash)
            .limit(20);
        if (input.intakeId) textHashQuery = textHashQuery.neq('intake_item_id', input.intakeId);
        const { data, error } = await textHashQuery;
        if (error) throw error;
        for (const transaction of data || []) textHashTransactionIds.add(transaction.id);
        transactions.push(...(data || []));
    }
    return { transactions, textHashTransactionIds };
}

export async function listFinanceNotificationPatterns(userId: string, sourceId: string) {
    return createAdminClient().rpc('finance_notification_patterns_for_user_v3', { p_user_id: userId, p_source_id: sourceId });
}

export async function updateFinanceNotificationPatternStatus(userId: string, sourceId: string, id: string, active: boolean, revision: number) {
    return createAdminClient().rpc('finance_set_notification_pattern_v1', {
        p_user_id:userId,p_source_id:sourceId,p_pattern_id:id,p_is_active:active,p_expected_revision:revision,
    });
}

export async function saveFinanceNotificationIgnoreRule(userId: string, rule: import('@/lib/types').FinanceNotificationIgnoreRuleInput) {
    return createAdminClient().rpc('finance_save_notification_ignore_rule_v1', {
        p_user_id: userId, p_source_id: rule.source_id, p_id: rule.id, p_revision: rule.revision,
        p_name: rule.name, p_prefix: rule.prefix, p_source_package: rule.source_package, p_is_active: rule.is_active,
    });
}
export async function saveFinanceNotificationPattern(userId: string, rule: import('@/lib/types').FinanceNotificationPatternEditInput) {
    if (rule.id === null) return createAdminClient().rpc('finance_create_notification_pattern_v1', {
        p_user_id:userId,p_source_id:rule.source_id,p_source_package:rule.source_package,
        p_name:rule.name,p_definition:rule.definition,p_is_active:rule.is_active,
    });
    return createAdminClient().rpc('finance_save_notification_pattern_v1', {
        p_user_id:userId,p_source_id:rule.source_id,p_id:rule.id,p_revision:rule.revision,
        p_name:rule.name,p_definition:rule.definition,p_is_active:rule.is_active,
    });
}
