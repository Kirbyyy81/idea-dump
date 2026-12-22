import { parseForeignDetails } from '@/lib/finance/transactions/foreignCurrency';
import { parseFinanceTagIds } from '@/lib/finance/tagValues';
import { FINANCE_LINK_LABELS } from '@/lib/finance/review';
import type { FinanceLinkChanges, FinanceLinkField, FinanceReviewDuplicateTransaction } from '@/lib/types';
import {
    FinanceTransactionDirection,
    FinanceTransactionStatus,
} from '@/lib/types';
import { FINANCE_V1_CURRENCY } from '@/lib/finance/core/constants';
import { isFinanceIdempotencyKey } from '@/lib/finance/transactions/idempotency';
import { getFinanceSourcePreset, normalizeFinanceSourceAliases } from '@/lib/finance/ocr/sourceDetection';
import {
    FinanceFieldErrors,
    MAX_FINANCE_MERCHANT_LENGTH,
    getFinanceTransactionFieldErrors,
    normalizeFinanceDate,
    toPositiveFinanceAmount,
} from '@/lib/finance/core/values';
import {
    FINANCE_SHARE_MIME_TYPES,
    MAX_FINANCE_SHARE_BATCH_BYTES,
    MAX_FINANCE_SHARE_FILE_BYTES,
    MAX_FINANCE_SHARE_FILES,
} from '@/lib/finance/share/server';
import { isTextWithinLength } from '@/shared/validation';

const TRANSACTION_DIRECTIONS: FinanceTransactionDirection[] = ['expense', 'income'];
const TRANSACTION_STATUSES: FinanceTransactionStatus[] = ['confirmed', 'review', 'duplicate', 'rejected'];
const RULE_MATCH_TYPES = ['exact_phrase', 'merchant_alias', 'keyword', 'account_hint', 'screenshot_text'] as const;

export type FinanceValidationResult<T> = { data: T } | { error: string; field_errors?: FinanceFieldErrors };

export interface FinanceCategoryCreateInput {
    name: string;
}

export interface FinanceCategoryUpdateInput {
    id: string;
    updates: Record<string, unknown>;
    archiveRequested: boolean;
}

export interface FinanceSourceCreateInput {
    balance_tracking_start_date: string | null;
    name: string;
    filename_aliases: string[];
    ocr_aliases: string[];
}

export interface FinanceSourceUpdateInput {
    id: string;
    updates: Record<string, unknown>;
    archiveRequested: boolean;
}

export interface FinanceRuleInput {
    name: string;
    match_type: (typeof RULE_MATCH_TYPES)[number];
    pattern: string;
    screenshot_markers?: string[];
    merchant_name?: string | null;
    distinct_references?: boolean;
    source_id: string | null;
    category_id: string | null;
    direction: FinanceTransactionDirection | null;
    priority: number;
}

export interface FinanceRuleUpdateInput {
    id: string;
    updates: Record<string, unknown>;
}

export interface FinanceTransactionInput {
    tag_ids?: string[];
    foreign_amount?: string | null;
    foreign_currency?: string | null;
    source_id: string;
    category_id: string | null;
    direction: FinanceTransactionDirection;
    amount: number;
    currency: typeof FINANCE_V1_CURRENCY;
    merchant: string | null;
    payee_name: string | null;
    reference_number: string | null;
    transaction_date: string;
    notes: string | null;
}

export interface FinanceReviewConfirmInput extends FinanceTransactionInput {
    candidate_id: string;
    allow_duplicate: boolean;
    duplicate_override_reason: string | null;
}

export interface FinanceShareFileInput {
    client_id: string;
    original_filename: string;
    mime_type: string;
    file_size: number;
}

export function isFinanceUuid(value: unknown): value is string {
    return typeof value === 'string'
        && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim());
}

export function toRequiredFinanceText(value: unknown) {
    return typeof value === 'string' ? value.trim() : '';
}

export function toNullableFinanceText(value: unknown) {
    return toRequiredFinanceText(value) || null;
}

export function toBoundedNullableFinanceText(value: unknown, maxLength: number) {
    const text = toNullableFinanceText(value);
    return text && text.length <= maxLength ? text : null;
}

export function toFinanceInteger(value: unknown) {
    const parsed = typeof value === 'number' ? value : Number(value);
    return Number.isInteger(parsed) && parsed >= -2_147_483_648 && parsed <= 2_147_483_647
        ? parsed
        : null;
}

export function normalizeFinanceReferenceNumber(value: unknown) {
    const text = toBoundedNullableFinanceText(value, 200);
    return text ? text.normalize('NFKC').toUpperCase() : null;
}

export function isFinanceTransactionDirection(value: unknown): value is FinanceTransactionDirection {
    return TRANSACTION_DIRECTIONS.includes(value as FinanceTransactionDirection);
}

export function isFinanceTransactionStatus(value: unknown): value is FinanceTransactionStatus {
    return TRANSACTION_STATUSES.includes(value as FinanceTransactionStatus);
}

function isFinanceRuleMatchType(value: unknown): value is (typeof RULE_MATCH_TYPES)[number] {
    return RULE_MATCH_TYPES.includes(value as (typeof RULE_MATCH_TYPES)[number]);
}

export function parseFinanceCategoryCreate(body: Record<string, unknown>): FinanceValidationResult<FinanceCategoryCreateInput> {
    const name = toRequiredFinanceText(body.name);
    if (!name) return { error: 'Category name is required' };
    if (!isTextWithinLength(name, 120)) {
        return { error: 'Category name must be 120 characters or fewer' };
    }
    return { data: { name } };
}

export function parseFinanceCategoryUpdate(body: Record<string, unknown>): FinanceValidationResult<FinanceCategoryUpdateInput> {
    const id = toRequiredFinanceText(body.id);
    if (!id) return { error: 'Category ID is required' };
    if (!isFinanceUuid(id)) return { error: 'Category ID must be a valid UUID' };
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.name !== undefined) {
        const name = toRequiredFinanceText(body.name);
        if (!name) return { error: 'Category name is required' };
        if (!isTextWithinLength(name, 120)) {
            return { error: 'Category name must be 120 characters or fewer' };
        }
        updates.name = name;
    }
    if (body.is_archived !== undefined) {
        if (typeof body.is_archived !== 'boolean') return { error: 'Archived state must be true or false' };
        updates.is_archived = body.is_archived;
    }
    if (Object.keys(updates).length === 1) return { error: 'No category changes were provided' };
    const archiveRequested = body.is_archived !== undefined;
    if (archiveRequested) {
        const combinedFields = Object.keys(updates).filter((key) => !['updated_at', 'is_archived'].includes(key));
        if (combinedFields.length > 0) return { error: 'Archive or restore a category separately from other edits' };
    }
    return { data: { id, updates, archiveRequested } };
}

function parseTrackingStartDate(value: unknown): FinanceValidationResult<string | null> {
    if (value === undefined || value === null) return { data: null };
    const date = normalizeFinanceDate(value);
    return date ? { data: date } : { error: 'Choose a valid balance tracking start date' };
}

export function parseFinanceSourceCreate(body: Record<string, unknown>): FinanceValidationResult<FinanceSourceCreateInput> {
    const name = toRequiredFinanceText(body.name);
    if (!name) return { error: 'Source name is required' };
    if (!isTextWithinLength(name, 120)) {
        return { error: 'Source name must be 120 characters or fewer' };
    }
    const startDate = parseTrackingStartDate(body.balance_tracking_start_date);
    if ('error' in startDate) return startDate;
    const preset = getFinanceSourcePreset(name);
    const filenameAliases = body.filename_aliases === undefined
        ? preset.filenameAliases
        : normalizeFinanceSourceAliases(body.filename_aliases);
    const ocrAliases = body.ocr_aliases === undefined
        ? preset.ocrAliases
        : normalizeFinanceSourceAliases(body.ocr_aliases);
    if (!filenameAliases) return { error: 'Filename aliases must contain up to 20 non-empty values of 120 characters or fewer' };
    if (!ocrAliases) return { error: 'OCR aliases must contain up to 20 non-empty values of 120 characters or fewer' };
    return { data: { name, filename_aliases: filenameAliases, ocr_aliases: ocrAliases, balance_tracking_start_date: startDate.data } };
}

export function parseFinanceSourceUpdate(body: Record<string, unknown>): FinanceValidationResult<FinanceSourceUpdateInput> {
    const id = toRequiredFinanceText(body.id);
    if (!id) return { error: 'Source ID is required' };
    if (!isFinanceUuid(id)) return { error: 'Source ID must be a valid UUID' };
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.name !== undefined) {
        const name = toRequiredFinanceText(body.name);
        if (!name) return { error: 'Source name is required' };
        if (!isTextWithinLength(name, 120)) {
            return { error: 'Source name must be 120 characters or fewer' };
        }
        updates.name = name;
    }
    if (body.is_archived !== undefined) {
        if (typeof body.is_archived !== 'boolean') return { error: 'Archived state must be true or false' };
        updates.is_archived = body.is_archived;
    }
    if (body.balance_tracking_start_date !== undefined) {
        const startDate = parseTrackingStartDate(body.balance_tracking_start_date);
        if ('error' in startDate) return startDate;
        updates.balance_tracking_start_date = startDate.data;
    }
    if (body.filename_aliases !== undefined) {
        const aliases = normalizeFinanceSourceAliases(body.filename_aliases);
        if (!aliases) return { error: 'Filename aliases must contain up to 20 non-empty values of 120 characters or fewer' };
        updates.filename_aliases = aliases;
    }
    if (body.ocr_aliases !== undefined) {
        const aliases = normalizeFinanceSourceAliases(body.ocr_aliases);
        if (!aliases) return { error: 'OCR aliases must contain up to 20 non-empty values of 120 characters or fewer' };
        updates.ocr_aliases = aliases;
    }
    if (Object.keys(updates).length === 1) return { error: 'No source changes were provided' };
    const archiveRequested = body.is_archived !== undefined;
    if (archiveRequested) {
        const combinedFields = Object.keys(updates).filter((key) => !['updated_at', 'is_archived'].includes(key));
        if (combinedFields.length > 0) return { error: 'Archive or restore a source separately from other edits' };
    }
    return { data: { id, updates, archiveRequested } };
}

function parseFinanceRuleValues(
    body: Record<string, unknown>,
    options: { partial: boolean }
): FinanceValidationResult<Partial<FinanceRuleInput>> {
    const values: Partial<FinanceRuleInput> = {};
    if (!options.partial || body.name !== undefined) {
        const name = toRequiredFinanceText(body.name);
        if (!name) return { error: 'Rule name is required' };
        if (!isTextWithinLength(name, 120)) {
            return { error: 'Rule name must be 120 characters or fewer' };
        }
        values.name = name;
    }
    if (!options.partial || body.pattern !== undefined) {
        const pattern = toRequiredFinanceText(body.pattern);
        if (!pattern) return { error: 'Match pattern is required' };
        if (!isTextWithinLength(pattern, 500)) {
            return { error: 'Match pattern must be 500 characters or fewer' };
        }
        values.pattern = pattern;
    }
    if (!options.partial || body.match_type !== undefined) {
        if (!isFinanceRuleMatchType(body.match_type)) return { error: 'Select a valid match type' };
        values.match_type = body.match_type;
    }
    if (body.screenshot_markers !== undefined) {
        const markers = body.screenshot_markers;
        if (!Array.isArray(markers) || markers.length > 12 || markers.some(marker => (
            typeof marker !== 'string' || !marker.trim() || !isTextWithinLength(marker.trim(), 120)
        ))) {
            return { error: 'Enter up to 12 screenshot markers, each 120 characters or fewer' };
        }
        values.screenshot_markers = markers.map((marker: string) => marker.trim());
    }
    if (body.merchant_name !== undefined) {
        const merchant = toNullableFinanceText(body.merchant_name);
        if ((body.merchant_name !== null && typeof body.merchant_name !== 'string')
            || (merchant && !isTextWithinLength(merchant, MAX_FINANCE_MERCHANT_LENGTH))) {
            return { error: `Merchant must be ${MAX_FINANCE_MERCHANT_LENGTH} characters or fewer` };
        }
        values.merchant_name = merchant;
    }
    if (body.distinct_references !== undefined) {
        if (typeof body.distinct_references !== 'boolean') return { error: 'Choose whether to use distinct references' };
        values.distinct_references = body.distinct_references;
    }
    if (!options.partial || body.source_id !== undefined) {
        const sourceId = toNullableFinanceText(body.source_id);
        if (sourceId && !isFinanceUuid(sourceId)) return { error: 'Source ID must be a valid UUID' };
        values.source_id = sourceId;
    }
    if (!options.partial || body.category_id !== undefined) {
        const categoryId = toNullableFinanceText(body.category_id);
        if (categoryId && !isFinanceUuid(categoryId)) return { error: 'Category ID must be a valid UUID' };
        values.category_id = categoryId;
    }
    if (!options.partial || body.direction !== undefined) {
        const direction = body.direction === undefined || body.direction === null || body.direction === ''
            ? null
            : isFinanceTransactionDirection(body.direction)
                ? body.direction
                : undefined;
        if (direction === undefined) return { error: 'Select a valid direction' };
        values.direction = direction;
    }
    if (!options.partial || body.priority !== undefined) {
        const priority = body.priority === undefined ? 100 : toFinanceInteger(body.priority);
        if (priority === null) return { error: 'Priority must be a valid whole number' };
        values.priority = priority;
    }
    return { data: values };
}

export function parseFinanceRuleCreate(body: Record<string, unknown>): FinanceValidationResult<FinanceRuleInput> {
    const parsed = parseFinanceRuleValues(body, { partial: false });
    if ('error' in parsed) return parsed;
    return { data: parsed.data as FinanceRuleInput };
}

export function parseFinanceRuleUpdate(body: Record<string, unknown>): FinanceValidationResult<FinanceRuleUpdateInput> {
    const id = toRequiredFinanceText(body.id);
    if (!id) return { error: 'Rule ID is required' };
    if (!isFinanceUuid(id)) return { error: 'Rule ID must be a valid UUID' };
    const parsed = parseFinanceRuleValues(body, { partial: true });
    if ('error' in parsed) return parsed;
    const updates: Record<string, unknown> = { ...parsed.data, updated_at: new Date().toISOString() };
    if (body.is_active !== undefined) {
        if (typeof body.is_active !== 'boolean') return { error: 'Active state must be true or false' };
        updates.is_active = body.is_active;
    }
    return { data: { id, updates } };
}

export function parseFinanceTransaction(
    body: Record<string, unknown>,
    today: string
): FinanceValidationResult<FinanceTransactionInput> {
    let tagIds: string[] | undefined;
    try { if (body.tag_ids !== undefined) tagIds = parseFinanceTagIds(body.tag_ids); }
    catch { return { error: 'Choose up to 50 valid tags' }; }
    const sourceId = toRequiredFinanceText(body.source_id);
    const amount = toPositiveFinanceAmount(body.amount);
    const transactionDate = normalizeFinanceDate(body.transaction_date);
    const categoryId = toNullableFinanceText(body.category_id);
    const direction = isFinanceTransactionDirection(body.direction) ? body.direction : null;
    const hasAmount = Object.hasOwn(body, 'foreign_amount');
    const hasCurrency = Object.hasOwn(body, 'foreign_currency');
    const foreign = parseForeignDetails(body);
    const fieldErrors = { ...getFinanceTransactionFieldErrors(body, today, { validateIds: true }), ...foreign.errors };
    if (hasAmount !== hasCurrency) {
        if (!hasAmount) fieldErrors.foreign_amount = 'Send foreign currency and amount together';
        if (!hasCurrency) fieldErrors.foreign_currency = 'Send foreign currency and amount together';
    }
    if (Object.keys(fieldErrors).length > 0 || amount === null || !transactionDate || !direction) {
        return { error: 'Check the highlighted fields', field_errors: fieldErrors };
    }
    return {
        data: {
            ...(tagIds === undefined ? {} : { tag_ids: tagIds }),
            ...(hasAmount && hasCurrency ? foreign.details : {}),
            source_id: sourceId,
            category_id: categoryId,
            direction,
            amount,
            currency: FINANCE_V1_CURRENCY,
            merchant: toNullableFinanceText(body.merchant),
            payee_name: body.has_payee === true ? toNullableFinanceText(body.payee_name) : null,
            reference_number: normalizeFinanceReferenceNumber(body.reference_number),
            transaction_date: transactionDate,
            notes: toNullableFinanceText(body.notes),
        },
    };
}

export function parseManualFinanceTransactionCreate(
    body: Record<string, unknown>,
    today: string
): FinanceValidationResult<FinanceTransactionInput & { idempotency_key: string }> {
    const idempotencyKey = toRequiredFinanceText(body.idempotency_key);
    if (!idempotencyKey) return { error: 'Transaction request ID is required' };
    if (!isFinanceIdempotencyKey(idempotencyKey)) return { error: 'Transaction request ID must be a valid UUID' };
    const parsed = parseFinanceTransaction(body, today);
    if ('error' in parsed) return parsed;
    return { data: { ...parsed.data, idempotency_key: idempotencyKey } };
}

export function parseFinanceReviewAction(body: Record<string, unknown>): FinanceValidationResult<{ candidate_id: string; action: string }> {
    const candidateId = toRequiredFinanceText(body.candidate_id);
    const action = toRequiredFinanceText(body.action);
    if (!candidateId) return { error: 'Candidate ID is required' };
    if (!isFinanceUuid(candidateId)) return { error: 'Candidate ID must be a valid UUID' };
    return { data: { candidate_id: candidateId, action } };
}

export function parseFinanceReviewConfirm(
    body: Record<string, unknown>,
    today: string
): FinanceValidationResult<FinanceReviewConfirmInput> {
    const candidateId = toRequiredFinanceText(body.candidate_id);
    if (!candidateId || !isFinanceUuid(candidateId)) {
        return { error: !candidateId ? 'Candidate ID is required' : 'Candidate ID must be a valid UUID' };
    }
    const parsed = parseFinanceTransaction(body, today);
    if ('error' in parsed) return parsed;
    if (body.duplicate_override_reason != null && (
        typeof body.duplicate_override_reason !== 'string'
        || !isTextWithinLength(body.duplicate_override_reason, 500)
    )) {
        return {
            error: 'Check the highlighted fields',
            field_errors: { duplicate_override_reason: 'Duplicate override reason must be 500 characters or fewer' },
        };
    }
    return {
        data: {
            ...parsed.data,
            candidate_id: candidateId,
            allow_duplicate: body.allow_duplicate === true,
            duplicate_override_reason: toBoundedNullableFinanceText(body.duplicate_override_reason, 500),
        },
    };
}

export function parseFinanceSharePrepare(body: Record<string, unknown>): FinanceValidationResult<{ request_id: string; files: FinanceShareFileInput[] }> {
    const requestId = toRequiredFinanceText(body.request_id);
    const files = parseFinanceShareFiles(body.files);
    if (!isFinanceUuid(requestId) || !files) {
        return { error: 'Choose 1 to 10 valid PNG, JPEG, or WebP images up to 4 MB each' };
    }
    return { data: { request_id: requestId, files } };
}

export function parseFinanceShareCommit(body: Record<string, unknown>): FinanceValidationResult<{ batch_id: string; reservation_id: string }> {
    const batchId = toRequiredFinanceText(body.batch_id);
    const reservationId = toRequiredFinanceText(body.reservation_id);
    if (!isFinanceUuid(batchId) || !isFinanceUuid(reservationId)) {
        return { error: 'Batch and reservation IDs must be valid UUIDs' };
    }
    return { data: { batch_id: batchId, reservation_id: reservationId } };
}

function parseFinanceShareFiles(value: unknown): FinanceShareFileInput[] | null {
    if (!Array.isArray(value) || value.length < 1 || value.length > MAX_FINANCE_SHARE_FILES) return null;
    const files: FinanceShareFileInput[] = [];
    const clientIds = new Set<string>();
    let totalBytes = 0;
    for (const entry of value) {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
        const file = entry as Record<string, unknown>;
        const clientId = toRequiredFinanceText(file.client_id);
        const name = toRequiredFinanceText(file.name);
        const mimeType = typeof file.mime_type === 'string' ? file.mime_type.trim().toLowerCase() : '';
        const fileSize = Number(file.size);
        if (
            !isFinanceUuid(clientId)
            || clientIds.has(clientId)
            || !name
            || name.length > 255
            || /[\u0000-\u001f\u007f]/.test(name)
            || !FINANCE_SHARE_MIME_TYPES.has(mimeType)
            || !Number.isSafeInteger(fileSize)
            || fileSize < 1
            || fileSize > MAX_FINANCE_SHARE_FILE_BYTES
        ) {
            return null;
        }
        clientIds.add(clientId);
        totalBytes += fileSize;
        files.push({
            client_id: clientId,
            original_filename: name,
            mime_type: mimeType,
            file_size: fileSize,
        });
    }
    return totalBytes <= MAX_FINANCE_SHARE_BATCH_BYTES ? files : null;
}

export function parseFinanceLinkChanges(
    raw: unknown, saved: FinanceReviewDuplicateTransaction, today: string
): FinanceValidationResult<FinanceLinkChanges> {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: 'Choose the details to link' };
    const changes = raw as Record<string, unknown>;
    for (const [field, value] of Object.entries(changes)) {
        if (!Object.hasOwn(FINANCE_LINK_LABELS, field)
            || (field === 'amount' ? typeof value !== 'number' : typeof value !== 'string' || !value.trim())) {
            return { error: 'Choose valid transaction details to link' };
        }
    }
    const merged = { ...saved, payee_name: saved.finance_payee?.name || null, ...changes };
    const parsed = parseFinanceTransaction({ ...merged, has_payee: Boolean(merged.payee_name) }, today);
    if ('error' in parsed) return parsed;
    return { data: Object.fromEntries(Object.keys(changes).map((key) => [key, parsed.data[key as FinanceLinkField]])) as FinanceLinkChanges };
}
