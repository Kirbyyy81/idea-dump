'use client';

import { FinanceForeignFields } from '@/app/finance/_components/FinanceForeignFields';
import { submitFinanceFormOnEnter } from '@/app/finance/_components/submitFinanceFormOnEnter';
import { foreignFormDetails, parseForeignDetails, type ForeignForm } from '@/lib/finance/transactions/foreignCurrency';
import { NotificationExtractionStatus } from './NotificationExtractionStatus';
import { FinanceDuplicateLink } from './FinanceDuplicateLink';
import type { FinanceLinkChanges } from '@/lib/types';
import { FormEvent, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FinanceTransactionRow } from '../../_components/FinanceTransactionRow';
import { AppShell } from '@/components/organisms/AppShell';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import {
    CheckDoodleIcon,
    CloseDoodleIcon,
    OcrDoodleIcon,
    RefreshDoodleIcon,
    WarningDoodleIcon,
} from '@/components/atoms/DoodleIcons';
import { Input } from '@/components/atoms/Input';
import { DatePicker } from '@/components/atoms/DatePicker';
import { Select } from '@/components/atoms/Select';
import { Textarea } from '@/components/atoms/Textarea';
import { Toggle } from '@/components/atoms/Toggle';
import {
    FinanceCategoryDetail,
    FinanceDuplicateSignal,
    FinanceFailedIntake,
    FinanceReviewCandidate,
    FinanceSourceDetail,
    FinanceTransactionDirection,
} from '@/lib/types';
import { useAlert } from '@/lib/contexts/AlertContext';
import {
    FinanceFormErrorSummary,
    focusFirstFinanceError,
} from '@/app/finance/_components/FinanceFormValidation';
import { formatCurrency } from '@/lib/utils';
import {
    getFinanceReferenceCategoryOptions,
} from '@/lib/finance/catalog';
import { persistVirtualDefaultCategory } from '@/lib/finance/catalogClient';
import {
    FINANCE_TIME_ZONE_HEADER,
    FinanceFieldErrors,
    FinanceTransactionField,
    getFinanceTransactionFieldErrors,
    getFinanceTimeZone,
    MAX_FINANCE_AMOUNT,
    MAX_FINANCE_MERCHANT_LENGTH,
    MAX_FINANCE_NAME_LENGTH,
    MAX_FINANCE_NOTES_LENGTH,
    MAX_FINANCE_PAYEE_LENGTH,
    MAX_FINANCE_REFERENCE_LENGTH,
    toPositiveFinanceAmount,
} from '@/lib/finance/core/values';
import { FinanceApiError, financeApiRequest } from '@/lib/finance/core/client';
import { setFinancePayeeClassification } from '@/lib/finance/transactions/payeeClassification';
import { FinanceReferenceDataState, useFinanceReferenceData } from '@/app/finance/_components/FinanceReferenceData';

const NEW_SOURCE = '__new_source__';
const NEW_CATEGORY = '__new_category__';

const DUPLICATE_SIGNAL_LABELS: Record<FinanceDuplicateSignal, string> = {
    image_hash: 'Same screenshot',
    ocr_text_hash: 'Same normalized OCR text',
    reference_number: 'Same reference number',
    amount: 'Same amount',
    transaction_date: 'Same transaction date',
    source: 'Same source',
    merchant: 'Same merchant',
};

interface ReviewForm extends ForeignForm {
    source_id: string;
    category_id: string;
    direction: FinanceTransactionDirection;
    amount: string;
    merchant: string;
    has_payee: boolean;
    payee_name: string;
    reference_number: string;
    transaction_date: string;
    notes: string;
    allow_duplicate: boolean;
    duplicate_override_reason: string;
}

interface PendingReviewDraft {
    candidateId: string;
    form: ReviewForm;
    isDirectionProposalPending: boolean;
    isDateProposalPending: boolean;
    newSourceName?: string;
    newCategoryName?: string;
}

function formFromCandidate(candidate: FinanceReviewCandidate, today: string): ReviewForm {
    const payload = candidate.payload;
    return {
        source_id: payload.source_id || '',
        category_id: payload.category_id || '',
        direction: payload.direction || 'expense',
        amount: payload.amount?.toString() || '',
        ...foreignFormDetails(payload),
        merchant: payload.merchant || '',
        has_payee: Boolean(payload.payee_name || payload.payee_id),
        payee_name: payload.payee_name || '',
        reference_number: payload.reference_number || payload.reference || '',
        transaction_date: payload.transaction_date || today,
        notes: payload.notes || '',
        allow_duplicate: false,
        duplicate_override_reason: '',
    };
}

function changeReviewSource(form: ReviewForm, candidate: FinanceReviewCandidate, sourceId: string) {
    const next = { ...form, source_id: sourceId };
    const p = candidate.payload;
    const fields = p.screenshot_suggestions;
    let needsDirection = false;
    if (fields?.length && form.source_id === p.source_id && sourceId !== p.source_id) {
        if (fields.includes('merchant') && form.merchant === p.merchant) next.merchant = '';
        if (fields.includes('direction') && form.direction === p.direction) {
            next.direction = 'expense';
            needsDirection = true;
        }
        if (p.category_assignment?.origin === 'learned' && form.category_id === p.category_id) next.category_id = '';
    }
    return { form: next, needsDirection };
}

function duplicateOutcome(candidate: FinanceReviewCandidate) {
    return candidate.duplicate_outcome
        || (candidate.payload.duplicate_transaction_id ? 'possible' : 'none');
}

interface FinanceReviewClientProps {
    initialCandidates: FinanceReviewCandidate[];
    initialFailedIntakes: FinanceFailedIntake[];
    initialSelectedId: string;
    today: string;
}

export function FinanceReviewClient({
    initialCandidates,
    initialFailedIntakes,
    initialSelectedId,
    today,
}: FinanceReviewClientProps) {
    const { showError, showSuccess, showSuccessToast } = useAlert();
    const router = useRouter();
    const {
        sources,
        categories,
        status: referenceStatus,
        error: referenceError,
        refresh: refreshReferenceData,
        upsertSource,
        upsertCategory,
    } = useFinanceReferenceData();
    const initialSelected = initialCandidates.find((candidate) => candidate.id === initialSelectedId) || null;
    const [candidates, setCandidates] = useState<FinanceReviewCandidate[]>(initialCandidates);
    const [failedIntakes, setFailedIntakes] = useState<FinanceFailedIntake[]>(initialFailedIntakes);
    const [selectedId, setSelectedId] = useState(initialSelectedId);
    const [form, setForm] = useState<ReviewForm | null>(() => (
        initialSelected ? formFromCandidate(initialSelected, today) : null
    ));
    const [newSourceName, setNewSourceName] = useState('');
    const [newCategoryName, setNewCategoryName] = useState('');
    const [isDirectionProposalPending, setIsDirectionProposalPending] = useState(
        Boolean(initialSelected && !initialSelected.payload.direction)
    );
    const [isDateProposalPending, setIsDateProposalPending] = useState(
        Boolean(initialSelected && !initialSelected.payload.transaction_date)
    );
    const [isSaving, setIsSaving] = useState(false);
    const [isRetryingQueue, setIsRetryingQueue] = useState(false);
    const [fieldErrors, setFieldErrors] = useState<FinanceFieldErrors>({});
    const [isRefreshing, startRefresh] = useTransition();
    const pendingDraftRef = useRef<PendingReviewDraft | null>(null);
    const mutationInProgress = useRef(false);
    const selected = candidates.find((candidate) => candidate.id === selectedId) || null;

    useEffect(() => {
        setCandidates(initialCandidates);
        setFailedIntakes(initialFailedIntakes);
        setSelectedId((current) => initialCandidates.some((item) => item.id === current)
            ? current
            : initialSelectedId);
    }, [initialCandidates, initialFailedIntakes, initialSelectedId]);
    useEffect(() => {
        const pendingDraft = pendingDraftRef.current;
        pendingDraftRef.current = null;
        if (selected && pendingDraft?.candidateId === selected.id) {
            setForm(pendingDraft.form);
            setIsDirectionProposalPending(pendingDraft.isDirectionProposalPending);
            setIsDateProposalPending(pendingDraft.isDateProposalPending);
            setNewSourceName(pendingDraft.newSourceName ?? '');
            setNewCategoryName(pendingDraft.newCategoryName ?? '');
        } else {
            setForm(selected ? formFromCandidate(selected, today) : null);
            setIsDirectionProposalPending(Boolean(selected && !selected.payload.direction));
            setIsDateProposalPending(Boolean(selected && !selected.payload.transaction_date));
            setNewSourceName('');
            setNewCategoryName('');
        }
        setFieldErrors({});
    }, [selected, today]);

    const availableCategories = useMemo(
        () => getFinanceReferenceCategoryOptions(categories),
        [categories]
    );

    const setReviewField = <Key extends keyof ReviewForm>(key: Key, value: ReviewForm[Key]) => {
        if (key === 'source_id' && selected && form && typeof value === 'string') {
            const changed = changeReviewSource(form, selected, value);
            setForm(changed.form);
            if (changed.needsDirection) setIsDirectionProposalPending(true);
        } else {
            setForm((current) => current ? { ...current, [key]: value } : current);
        }
        setFieldErrors((current) => {
            if (!current[key as FinanceTransactionField]) return current;
            const next = { ...current };
            delete next[key as FinanceTransactionField];
            return next;
        });
    };

    const setReviewPayeeClassification = (isPayee: boolean) => {
        setForm((current) => current ? {
            ...current,
            ...setFinancePayeeClassification(current, isPayee),
        } : current);
        setFieldErrors((current) => {
            const next = { ...current };
            delete next.merchant;
            delete next.has_payee;
            delete next.payee_name;
            return next;
        });
    };

    const resolveItem = async (
        action: 'confirm' | 'reject' | 'mark_duplicate' | 'link_duplicate',
        event?: FormEvent,
        changes?: FinanceLinkChanges
    ) => {
        event?.preventDefault();
        if (!selected || !form || mutationInProgress.current) return;
        const foreign = parseForeignDetails(form);
        let normalizedAmount: number | null = null;
        if (action === 'confirm') {
            const nextErrors = { ...getFinanceTransactionFieldErrors(form, today), ...foreign.errors };
            if (form.source_id === NEW_SOURCE) {
                delete nextErrors.source_id;
                if (!newSourceName.trim()) nextErrors.new_source_name = 'Enter the new source name';
            }
            if (form.category_id === NEW_CATEGORY) {
                delete nextErrors.category_id;
                if (!newCategoryName.trim()) nextErrors.new_category_name = 'Enter the new category name';
            }
            if (isDirectionProposalPending) nextErrors.direction = 'Confirm the proposed direction';
            if (isDateProposalPending) nextErrors.transaction_date = 'Confirm the proposed transaction date';
            const outcome = duplicateOutcome(selected);
            if (outcome !== 'none' && !form.allow_duplicate) {
                nextErrors.allow_duplicate = 'Confirm that this is a separate transaction';
            }
            if (outcome === 'strong' && !form.duplicate_override_reason.trim()) {
                nextErrors.duplicate_override_reason = 'Explain why this is a separate transaction';
            }
            if (Object.keys(nextErrors).length > 0) {
                setFieldErrors(nextErrors);
                focusFirstFinanceError(nextErrors, Object.keys(nextErrors) as FinanceTransactionField[]);
                return;
            }
            normalizedAmount = toPositiveFinanceAmount(form.amount);
            if (normalizedAmount === null) return;
        }
        setFieldErrors({});
        mutationInProgress.current = true;
        setIsSaving(true);
        let attemptedForm = form;
        try {
            let sourceId = form.source_id;
            let categoryId = form.category_id;
            if (action === 'confirm' && sourceId === NEW_SOURCE) {
                const sourcePayload = await financeApiRequest<{ data: FinanceSourceDetail }>('/api/finance/sources', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: newSourceName }),
                }, { fallbackMessage: 'Could not create source' });
                sourceId = sourcePayload.data.id;
                upsertSource(sourcePayload.data);
            }
            if (action === 'confirm' && categoryId === NEW_CATEGORY) {
                const categoryPayload = await financeApiRequest<{ data: FinanceCategoryDetail }>('/api/finance/categories', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        name: newCategoryName,
                    }),
                }, { fallbackMessage: 'Could not create category' });
                if (categoryPayload.data.is_archived) {
                    throw new Error(`Restore the ${categoryPayload.data.name} category in Finance settings before using it`);
                }
                categoryId = categoryPayload.data.id;
                upsertCategory(categoryPayload.data);
            }
            if (action === 'confirm') {
                const persistedCategory = await persistVirtualDefaultCategory(categoryId);
                if (persistedCategory) {
                    categoryId = persistedCategory.id;
                    upsertCategory(persistedCategory);
                }
            }
            attemptedForm = {
                ...form,
                source_id: sourceId,
                category_id: categoryId,
            };
            const requestBody = action === 'link_duplicate'
                ? { candidate_id: selected.id, action, matched_transaction_id: selected.duplicate_transaction?.id,
                    expected_updated_at: selected.duplicate_transaction?.updated_at, changes: changes || {} }
                : action === 'confirm'
                ? {
                    candidate_id: selected.id,
                    action,
                    ...form,
                    ...foreign.details,
                    amount: normalizedAmount,
                    source_id: sourceId,
                    category_id: categoryId,
                    matched_transaction_id: selected.payload.duplicate_transaction_id,
                }
                : action === 'mark_duplicate'
                    ? {
                        candidate_id: selected.id,
                        action,
                        matched_transaction_id: selected.payload.duplicate_transaction_id,
                    }
                    : { candidate_id: selected.id, action };
            await financeApiRequest('/api/finance/review', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', [FINANCE_TIME_ZONE_HEADER]: getFinanceTimeZone() },
                body: JSON.stringify(requestBody),
            }, { fallbackMessage: 'Could not update review item' });
            setCandidates((current) => current.filter((item) => item.id !== selected.id));
            showSuccess(action === 'confirm'
                ? 'Transaction confirmed'
                : action === 'link_duplicate'
                    ? 'Details linked to the existing transaction'
                    : action === 'mark_duplicate'
                        ? 'Review item marked as duplicate'
                        : 'Review item rejected');
        } catch (error) {
            if (error instanceof FinanceApiError && Object.keys(error.fieldErrors).length > 0) {
                setFieldErrors(error.fieldErrors);
                focusFirstFinanceError(error.fieldErrors, Object.keys(error.fieldErrors) as FinanceTransactionField[]);
                return;
            }
            if (error instanceof FinanceApiError && error.status === 409) {
                pendingDraftRef.current = {
                    candidateId: selected.id,
                    form: attemptedForm,
                    isDirectionProposalPending,
                    isDateProposalPending,
                };
                startRefresh(() => {
                    router.refresh();
                });
            }
            showError(error instanceof Error ? error.message : 'Could not update review item');
        } finally {
            mutationInProgress.current = false;
            setIsSaving(false);
        }
    };

    const retryQueue = async () => {
        if (mutationInProgress.current || isRefreshing || !candidates.length) return;
        mutationInProgress.current = true;
        let added = 0;
        const results = new Map<string, FinanceReviewCandidate | null>();
        const headers = { 'Content-Type': 'application/json', [FINANCE_TIME_ZONE_HEADER]: getFinanceTimeZone() };
        setIsRetryingQueue(true);
        try {
            // Use the existing owner-scoped Retry path and let each save settle before the next duplicate check.
            for (const candidate of candidates) {
                try {
                    const response = await financeApiRequest<{ data?: FinanceReviewCandidate; success?: boolean }>('/api/finance/review', {
                        method: 'POST',
                        headers,
                        body: JSON.stringify({ action: 'retry', candidate_id: candidate.id }),
                    });
                    if (response.data?.id === candidate.id) {
                        results.set(candidate.id, response.data);
                    } else if (response.success === true) {
                        results.set(candidate.id, null);
                        added++;
                    }
                } catch (error) {
                    if (error instanceof FinanceApiError && (error.status === 401 || error.status === 403)) break;
                }
            }
        } finally {
            const refreshed = selected && results.get(selected.id);
            if (selected && form && refreshed) {
                const original = formFromCandidate(selected, today);
                const edits = Object.fromEntries(Object.entries(form).filter(([field, value]) =>
                    field !== 'allow_duplicate' && field !== 'duplicate_override_reason'
                    && value !== original[field as keyof ReviewForm]));
                const retried = formFromCandidate(refreshed, today);
                const changed = changeReviewSource(retried, refreshed, typeof edits.source_id === 'string' ? edits.source_id : retried.source_id);
                pendingDraftRef.current = {
                    candidateId: selected.id,
                    form: { ...changed.form, ...edits },
                    isDirectionProposalPending: !('direction' in edits || (!selected.payload.direction && !isDirectionProposalPending))
                        && (!refreshed.payload.direction || changed.needsDirection),
                    isDateProposalPending: !('transaction_date' in edits || (!selected.payload.transaction_date && !isDateProposalPending))
                        && !refreshed.payload.transaction_date,
                    newSourceName,
                    newCategoryName,
                };
            }
            setCandidates(current => current.flatMap(candidate => {
                const result = results.get(candidate.id);
                return result === null ? [] : [result ?? candidate];
            }));
            setSelectedId(current => results.get(current) === null
                ? candidates.find(candidate => results.get(candidate.id) !== null)?.id ?? ''
                : current);
            setIsRetryingQueue(false);
            mutationInProgress.current = false;
            showSuccessToast(`Reviewed ${results.size}. Added ${added}.`);
        }
    };

    return (
        <AppShell contentClassName="p-5 md:p-8" pageTitle="Review queue" headerAction={
            candidates.length > 0 ? <Button type="button" variant="secondary" icon={<RefreshDoodleIcon size={15} />}
                onClick={() => void retryQueue()} disabled={isSaving || isRefreshing} isLoading={isRetryingQueue}>
                Retry and add if complete
            </Button> : undefined
        }>
            <div className="mx-auto max-w-7xl">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
                    <section className="border border-border-default bg-bg-surface">
                        {isRefreshing && <span className="sr-only" role="status">Refreshing review queue...</span>}
                        <div className="border-b border-border-default px-5 py-4"><h2 className="text-base font-bold">Awaiting review <span className="text-text-muted">({candidates.length})</span></h2></div>
                        <div className="divide-y divide-border-default" aria-live="polite" aria-busy={isRefreshing || isRetryingQueue}
                            inert={isRetryingQueue}>
                            {candidates.map((candidate) => {
                                const outcome = duplicateOutcome(candidate);
                                return (
                                    <FinanceTransactionRow
                                        key={candidate.id}
                                        density="compact"
                                        onSelect={() => setSelectedId(candidate.id)}
                                        selected={candidate.id === selectedId}
                                        payeeName={candidate.payload.payee_name}
                                        merchant={candidate.payload.merchant}
                                        sourceName={sources.find((source) => source.id === candidate.payload.source_id)?.name}
                                        categoryName={candidate.payload.category_id ? categories.find((category) => category.id === candidate.payload.category_id)?.name || 'Category unavailable' : null}
                                        date={candidate.payload.transaction_date}
                                        direction={candidate.payload.direction}
                                        formattedAmount={candidate.payload.amount != null ? formatCurrency(candidate.payload.amount, candidate.payload.currency || 'MYR') : null}
                                        status={<>
                                            {candidate.id === selectedId && <span className="mb-1 block font-semibold text-accent-blue">Selected</span>}
                                            <span className="block text-text-muted">{candidate.intake?.source === 'notification' ? 'Bank notification' : `Confidence ${Math.round((candidate.confidence || 0) * 100)}%`}</span>
                                            {outcome !== 'none' && <span className="mt-1 flex items-center gap-1 font-semibold text-warning"><WarningDoodleIcon size={13} />{outcome === 'strong' ? 'Strong duplicate match' : 'Possible duplicate'}</span>}
                                        </>}
                                    />
                                );
                            })}
                            {!candidates.length && <p className="px-5 py-12 text-center text-sm text-text-muted">Review queue is clear.</p>}
                        </div>
                    </section>

                    {selected && form ? (
                        <form inert={isRetryingQueue} onSubmit={(event) => void resolveItem('confirm', event)} onKeyDown={submitFinanceFormOnEnter}>
                            <Card className="p-5">
                                <div className="flex items-center gap-2"><OcrDoodleIcon size={18} className="text-accent-blue" /><h2 className="text-base font-bold">Candidate details</h2></div>
                                {referenceStatus !== 'ready' && (
                                    <div className="mt-4 border border-dashed border-border-default">
                                        <FinanceReferenceDataState
                                            status={referenceStatus}
                                            error={referenceError}
                                            retry={refreshReferenceData}
                                        />
                                    </div>
                                )}
                                {selected.payload.matched_rule_names.length > 0 && <p className="mt-3 text-sm text-text-muted">Matched: {selected.payload.matched_rule_names.join(', ')}</p>}
                                {selected.intake?.source === 'notification' ? <p className="mt-2 text-xs text-text-muted">Bank notification. {selected.intake.notification?.date_provenance === 'posted_at' ? 'Date suggested from notification time in Malaysia. Verify before confirming.' : selected.intake.notification?.date_provenance === 'notification_text' ? 'Date read from notification.' : 'Transaction date unavailable.'}</p> : <p className="mt-2 text-xs text-text-muted">OCR confidence: {selected.intake?.ocr_confidence === null || selected.intake?.ocr_confidence === undefined ? 'Unavailable' : `${Math.round(selected.intake.ocr_confidence)}%`} Â· Normalizer version: {selected.intake?.normalizer_version ?? 'Legacy'}</p>}
                                {selected.payload.screenshot_suggestions?.length && form.source_id === selected.payload.source_id ? (
                                    <p className="mt-2 text-sm text-text-muted">
                                        Check the {selected.payload.screenshot_suggestions.join(' and ')} suggested from your corrections for this source.
                                    </p>
                                ) : null}
                                {selected.payload.category_assignment?.origin === 'learned' && (selected.payload.category_id ?? '') === form.category_id ? <p className="mt-2 text-sm text-text-muted">{selected.payload.category_assignment.status === 'applied' ? 'Category learned from your corrections.' : 'Category learning is paused or needs a consistent category choice.'}</p> : null}
                                {selected.payload.category_assignment?.origin === 'payee_mapping' && form.category_id === selected.payload.category_id ? <p className="mt-2 text-sm text-text-muted">Category set by your payee mapping.</p> : null}
                                {selected.payload.category_assignment?.origin === 'internal_transfer' && form.category_id === selected.payload.category_id ? <p className="mt-2 text-sm text-text-muted">A saved transfer rule set this category. Once confirmed, this entry counts toward totals until linked.</p> : null}
                                {selected.payload.category_assignment?.origin === 'payee_default' ? <p className="mt-2 text-sm text-text-muted">Food is the default for expense payments to payees.</p> : null}
                                {selected.intake?.source === 'notification' ? <NotificationExtractionStatus trace={selected.payload.notification_extraction} /> : null}
                                <FinanceFormErrorSummary errors={fieldErrors} />

                                {duplicateOutcome(selected) !== 'none' && (
                                    <div className="mt-4 border border-warning bg-warning-bg px-4 py-3 text-sm text-warning">
                                        <p className="font-semibold">{duplicateOutcome(selected) === 'strong' ? 'Strong duplicate match' : 'Possible duplicate match'}</p>
                                        {selected.duplicate_explanation && <p className="mt-1">{selected.duplicate_explanation}</p>}
                                        {selected.duplicate_signals?.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{selected.duplicate_signals.map((signal) => <span key={signal} className="border border-warning px-2 py-1 text-xs font-semibold">{DUPLICATE_SIGNAL_LABELS[signal]}</span>)}</div>}
                                        {selected.duplicate_transaction && <div className="mt-3 border-t border-warning pt-3">
                                            <p className="font-semibold">Existing transaction</p>
                                            <FinanceTransactionRow
                                                density="compact"
                                                payeeName={selected.duplicate_transaction.finance_payee?.name}
                                                merchant={selected.duplicate_transaction.merchant}
                                                sourceName={selected.duplicate_transaction.finance_source?.name}
                                                date={selected.duplicate_transaction.transaction_date}
                                                formattedAmount={formatCurrency(selected.duplicate_transaction.amount, selected.duplicate_transaction.currency || 'MYR')}
                                            />
                                        </div>}
                                        {selected.duplicate_transaction?.updated_at && <FinanceDuplicateLink
                                            key={`${selected.id}:${selected.duplicate_transaction.updated_at}`}
                                            saved={selected.duplicate_transaction}
                                            incoming={{ ...form, payee_name: form.has_payee ? form.payee_name : null,
                                                direction: isDirectionProposalPending ? undefined : form.direction,
                                                transaction_date: isDateProposalPending ? undefined : form.transaction_date }}
                                            sourceLabel={selected.intake?.source === 'notification' ? 'Notification' : 'Screenshot'}
                                            sources={sources} categories={categories} disabled={isSaving}
                                            onLink={(changes) => void resolveItem('link_duplicate', undefined, changes)}
                                        />}
                                        <Toggle id="review-allow-duplicate" toggleLabel="Confirm anyway" containerClassName="mt-3" errorMessage={fieldErrors.allow_duplicate} data-finance-field="allow_duplicate" checked={form.allow_duplicate} onChange={(allow_duplicate) => setReviewField('allow_duplicate', allow_duplicate)} />
                                        {form.allow_duplicate && <Textarea id="review-duplicate-reason" label="Override reason" containerClassName="mt-3" required={duplicateOutcome(selected) === 'strong'} errorMessage={fieldErrors.duplicate_override_reason} data-finance-field="duplicate_override_reason" maxLength={500} value={form.duplicate_override_reason} onChange={(event) => setReviewField('duplicate_override_reason', event.target.value)} placeholder="Why is this a separate transaction?" />}
                                    </div>
                                )}

                                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                                    <div>
                                        <Select
                                            id="review-direction"
                                            label="Direction"
                                            data-finance-field="direction"
                                            errorMessage={fieldErrors.direction}
                                            aria-label="Transaction direction"
                                            aria-describedby={isDirectionProposalPending ? 'direction-proposal-help' : undefined}
                                            value={form.direction}
                                            onChange={(direction) => {
                                                setReviewField('direction', direction as FinanceTransactionDirection);
                                                setIsDirectionProposalPending(false);
                                            }}
                                            options={[
                                                { value: 'expense', label: isDirectionProposalPending ? 'Expense (proposed)' : 'Expense' },
                                                { value: 'income', label: 'Income' },
                                            ]}
                                        />
                                        {isDirectionProposalPending && (
                                            <span id="direction-proposal-help" className="block text-xs text-warning">
                                                No direction was detected. Expense is proposed; verify it before confirming.
                                            </span>
                                        )}
                                    </div>
                                    <Input id="review-currency" label="Currency" value="MYR" readOnly aria-readonly="true" />
                                    <Input id="review-amount" label="Amount" required errorMessage={fieldErrors.amount} data-finance-field="amount" type="number" min="0.01" max={MAX_FINANCE_AMOUNT} step="0.01" value={form.amount} onChange={(event) => setReviewField('amount', event.target.value)} />
                                    {Boolean(selected.payload.foreign_currency || selected.payload.foreign_amount) && <div className="sm:col-span-2">
                                        <FinanceForeignFields id="review" value={form} myrAmount={form.amount}
                                            errors={fieldErrors} disabled={isSaving} onChange={setReviewField} />
                                    </div>}
                                    <Input id="review-reference" label="Transaction reference" containerClassName="md:col-span-2" errorMessage={fieldErrors.reference_number} data-finance-field="reference_number" maxLength={MAX_FINANCE_REFERENCE_LENGTH} value={form.reference_number} onChange={(event) => setReviewField('reference_number', event.target.value)} />
                                    <div className="space-y-4"><Select id="review-source" label="Source" required errorMessage={fieldErrors.source_id} data-finance-field="source_id" disabled={referenceStatus !== 'ready'} aria-label="Transaction source" value={form.source_id} onChange={(source_id) => setReviewField('source_id', source_id)} placeholder="Choose a source" options={[...sources.map((source) => ({ value: source.id, label: source.name })), { value: NEW_SOURCE, label: '+ Add new source' }]} />{form.source_id === NEW_SOURCE && <Input id="review-new-source" label="New source name" required errorMessage={fieldErrors.new_source_name} data-finance-field="new_source_name" maxLength={MAX_FINANCE_NAME_LENGTH} value={newSourceName} onChange={(event) => { setNewSourceName(event.target.value); setFieldErrors((current) => ({ ...current, new_source_name: undefined })); }} placeholder="e.g. Maybank" />}</div>
                                    <div className="space-y-4"><Select id="review-category" label="Category" errorMessage={fieldErrors.category_id} data-finance-field="category_id" disabled={referenceStatus !== 'ready'} aria-label="Transaction category" value={form.category_id} onChange={(category_id) => setReviewField('category_id', category_id)} placeholder="Uncategorised" options={[{ value: '', label: 'Uncategorised' }, ...availableCategories, { value: NEW_CATEGORY, label: '+ Add new category' }]} />{form.category_id === NEW_CATEGORY && <Input id="review-new-category" label="New category name" required errorMessage={fieldErrors.new_category_name} data-finance-field="new_category_name" maxLength={MAX_FINANCE_NAME_LENGTH} value={newCategoryName} onChange={(event) => { setNewCategoryName(event.target.value); setFieldErrors((current) => ({ ...current, new_category_name: undefined })); }} placeholder="e.g. Groceries" />}</div>
                                    <Input id="review-merchant" label="Merchant (optional)" errorMessage={fieldErrors.merchant} data-finance-field="merchant" maxLength={MAX_FINANCE_MERCHANT_LENGTH} value={form.merchant} onChange={(event) => setReviewField('merchant', event.target.value)} />
                                    <Toggle id="review-has-payee" label="Payee" toggleLabel="Is a payee" errorMessage={fieldErrors.has_payee} data-finance-field="has_payee" checked={form.has_payee} onChange={setReviewPayeeClassification} aria-label="Is a payee" />
                                    {form.has_payee && <Input id="review-payee" label="Payee" required errorMessage={fieldErrors.payee_name} data-finance-field="payee_name" maxLength={MAX_FINANCE_PAYEE_LENGTH} value={form.payee_name} onChange={(event) => setReviewField('payee_name', event.target.value)} />}
                                    <div><DatePicker id="review-date" label="Date" required errorMessage={fieldErrors.transaction_date} data-finance-field="transaction_date" max={today} ariaDescribedBy={isDateProposalPending ? 'date-proposal-help' : undefined} value={form.transaction_date} onChange={(value) => { setReviewField('transaction_date', value); setIsDateProposalPending(false); }} />{isDateProposalPending && <span id="date-proposal-help" className="mt-1 block text-xs text-warning">No date was detected. Today is proposed; confirm this date before continuing.</span>}{isDateProposalPending && <Button type="button" variant="ghost" onClick={() => { setIsDateProposalPending(false); setFieldErrors((current) => ({ ...current, transaction_date: undefined })); }}>Use proposed date</Button>}</div>
                                    <Textarea id="review-notes" label="Notes" containerClassName="md:col-span-2" errorMessage={fieldErrors.notes} data-finance-field="notes" maxLength={MAX_FINANCE_NOTES_LENGTH} value={form.notes} onChange={(event) => setReviewField('notes', event.target.value)} />
                                </div>

                                {selected.intake?.source === 'notification' ? <details className="mt-5 border border-border-default bg-bg-subtle"><summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Original notification</summary><div className="border-t border-border-default p-4"><pre className="max-h-64 overflow-auto whitespace-pre-wrap text-xs text-text-secondary">{[selected.intake.notification?.title, selected.intake.notification?.body, selected.intake.notification?.subtext].filter(Boolean).join('\n')}</pre><p className="mt-3 text-xs text-text-muted">Original text is deleted when you confirm, cancel, or mark this item as duplicate.</p></div></details> : <details className="mt-5 border border-border-default bg-bg-subtle"><summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Normalized OCR text</summary><pre className="max-h-64 overflow-auto whitespace-pre-wrap border-t border-border-default p-4 text-xs text-text-secondary">{selected.intake?.ocr_normalized_text || selected.intake?.ocr_text || 'No OCR text available.'}</pre></details>}
                                {selected.intake?.ocr_raw_text && selected.intake.ocr_raw_text !== selected.intake.ocr_normalized_text && <details className="mt-3 border border-border-default bg-bg-subtle"><summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Raw OCR text Â· {selected.intake.ocr_confidence === null ? 'confidence unavailable' : `${Math.round(selected.intake.ocr_confidence)}% confidence`}</summary><pre className="max-h-64 overflow-auto whitespace-pre-wrap border-t border-border-default p-4 text-xs text-text-secondary">{selected.intake.ocr_raw_text}</pre></details>}

                                <div className="mt-5 grid grid-cols-2 gap-3 sm:flex sm:justify-end">
                                    {selected.payload.duplicate_transaction_id && !selected.duplicate_transaction?.updated_at && <Button type="button" variant="secondary" className="col-span-2 sm:w-auto" onClick={() => void resolveItem('mark_duplicate')} disabled={isSaving}>Mark duplicate</Button>}
                                    <Button type="button" variant="ghost" className="w-full min-w-0 px-3 sm:w-auto" icon={<CloseDoodleIcon size={15} />} onClick={() => void resolveItem('reject')} disabled={isSaving}>Cancel transaction</Button>
                                    <Button type="submit" className="w-full min-w-0 px-3 sm:w-auto" icon={<CheckDoodleIcon size={15} />} isLoading={isSaving} disabled={isSaving}>Confirm transaction</Button>
                                </div>
                            </Card>
                        </form>
                    ) : <div className="grid min-h-72 place-items-center border border-dashed border-border-default text-sm text-text-muted">Select a review item.</div>}
                </div>

                {failedIntakes.length > 0 && (
                    <section className="mt-5 border border-error bg-error-bg" aria-labelledby="failed-intakes-heading">
                        <div className="border-b border-error/40 px-5 py-4">
                            <h2 id="failed-intakes-heading" className="text-base font-bold text-error">
                                Could not process <span className="text-text-secondary">({failedIntakes.length})</span>
                            </h2>
                        </div>
                        <ul className="divide-y divide-error/30">
                            {failedIntakes.map((intake) => (
                                <li key={intake.id} className="px-5 py-4">
                                    <p className="break-words font-semibold text-text-primary">
                                        {intake.original_filename || 'Transaction screenshot'}
                                    </p>
                                    <p className="mt-1 text-sm text-error">
                                        {intake.error_message || 'The screenshot could not be processed.'}
                                    </p>
                                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                                        <Link href="/finance/add?mode=screenshot" className="btn-primary text-center">
                                            Try another screenshot
                                        </Link>
                                        <Link href="/finance/add?mode=manual" className="btn-secondary text-center">
                                            Add manually
                                        </Link>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </div>
        </AppShell>
    );
}
