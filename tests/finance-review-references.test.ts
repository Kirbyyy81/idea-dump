import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveFinanceReviewCandidateForUser } from '@/lib/finance/core/service';
import type { FinanceOcrRule } from '@/lib/types';

const repo = vi.hoisted(() => ({
    getScreenshotReviewSuggestions: vi.fn(),
    findFinanceReviewCandidate: vi.fn(),
    findFinanceRule: vi.fn(),
    getOwnedFinanceSource: vi.fn(),
    getOwnedFinanceCategory: vi.fn(),
    listFinanceDuplicateCandidates: vi.fn(),
    updateFinanceReviewDuplicateAssessment: vi.fn(),
    confirmFinanceReviewCandidate: vi.fn(),
    listActiveFinanceSources: vi.fn(),
    listRuntimeFinanceSourceTemplates: vi.fn(),
    listRuntimeFinanceFieldTemplates: vi.fn(),
    listActiveFinanceRules: vi.fn(),
    listActiveFinancePayees: vi.fn(),
    updateFinanceIntakeSourceEvidence: vi.fn(),
    updateFinanceReviewCandidate: vi.fn(),
    autoConfirmFinanceScreenshot: vi.fn(),
}));
vi.mock('@/lib/finance/core/repository', () => repo);

const candidateId = 'a1000000-0000-4000-8000-000000000001';
const sourceId = 'a1000000-0000-4000-8000-000000000002';
const categoryId = 'a1000000-0000-4000-8000-000000000003';
const day = '2026-12-07';
const rule: FinanceOcrRule = {
    id: 'rail', name: 'Rail fares', source: 'screenshot', match_type: 'screenshot_text',
    pattern: 'Transaction Type Usage', screenshot_markers: ['RAIL LINE'],
    source_id: sourceId, category_id: categoryId, merchant_name: 'Synthetic Rail',
    direction: 'expense', distinct_references: true, priority: 100, is_active: true,
    auto_created_at: null, created_at: day,
};
const receipt = 'Details\nDate 07/12/2026\nAmount -RM 3.30\nTransaction Type\nUsage\nEntry SP RAIL LINE\nReference No. RIDE-002';
const input = {
    candidate_id: candidateId, source_id: sourceId, category_id: categoryId,
    amount: 3.30, transaction_date: day, currency: 'MYR', direction: 'expense',
    merchant: 'Synthetic Rail', reference_number: 'RIDE-002',
};
const existing = { ...input, id: 'existing-ride', intake_item_id: 'earlier-screenshot', reference_number: 'RIDE-001' };
const candidate = {
    id: candidateId, intake_item_id: 'screenshot', status: 'pending', matched_rule_id: rule.id,
    payload: { ...input, reference_number: 'ride-002' },
    intake: { source: 'screenshot', ocr_normalized_text: receipt },
};

beforeEach(() => {
    vi.resetAllMocks();
    repo.findFinanceReviewCandidate.mockResolvedValue({ data: candidate });
    repo.findFinanceRule.mockResolvedValue({ data: rule });
    repo.getOwnedFinanceSource.mockResolvedValue({ is_archived: false });
    repo.getOwnedFinanceCategory.mockResolvedValue({ is_archived: false });
    repo.listFinanceDuplicateCandidates.mockResolvedValue({ transactions: [existing], textHashTransactionIds: new Set() });
    repo.updateFinanceReviewDuplicateAssessment.mockResolvedValue({ data: { id: candidateId } });
    repo.confirmFinanceReviewCandidate.mockResolvedValue({ data: { confirmed: true, transaction: { ...input, id: 'new-ride' } } });
});

const confirm = (body: Record<string, unknown> = input) => resolveFinanceReviewCandidateForUser('owner', candidateId, 'confirm', body, day);

describe('manual confirmation of screenshot references', () => {
    it.each([
        candidate.intake,
        { source: 'screenshot', ocr_text: receipt },
    ])('saves a distinct ride from either normalized or raw screenshot text', async intake => {
        repo.findFinanceReviewCandidate.mockResolvedValue({ data: { ...candidate, intake } });
        await expect(confirm()).resolves.toMatchObject({ kind: 'transaction', data: { reference_number: 'RIDE-002' } });
        expect(repo.findFinanceRule).toHaveBeenCalledExactlyOnceWith('owner', rule.id);
        expect(repo.updateFinanceReviewDuplicateAssessment).toHaveBeenCalledWith('owner', candidateId, expect.objectContaining({
            duplicate_outcome: 'none',
        }));
        expect(repo.confirmFinanceReviewCandidate).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
            p_user_id: 'owner', p_reference_number: 'RIDE-002', p_allow_duplicate: false,
        }));
    });

    it.each([
        ['the screenshot no longer matches the rule', { ...candidate, intake: { source: 'screenshot', ocr_normalized_text: 'Card usage at a car park' } }, input],
        ['there is no screenshot text', { ...candidate, intake: { source: 'screenshot' } }, input],
        ['the candidate has no matched rule', { ...candidate, matched_rule_id: null }, input],
        ['the item is a notification', { ...candidate, intake: { source: 'notification' } }, input],
        ['the user changes the reference', candidate, { ...input, reference_number: 'RIDE-003' }],
        ['the submitted reference is empty', candidate, { ...input, reference_number: '' }],
    ])('retains the duplicate warning when %s', async (_label, entry, body) => {
        repo.findFinanceReviewCandidate.mockResolvedValue({ data: entry });
        await expect(confirm(body)).rejects.toMatchObject({ status: 409 });
        expect(repo.confirmFinanceReviewCandidate).not.toHaveBeenCalled();
    });

    it('retains the warning if the saved rule was deleted or references are identical', async () => {
        repo.findFinanceRule.mockResolvedValueOnce({ data: null });
        await expect(confirm()).rejects.toMatchObject({ status: 409 });
        repo.listFinanceDuplicateCandidates.mockResolvedValueOnce({
            transactions: [{ ...existing, reference_number: 'RIDE-002' }], textHashTransactionIds: new Set(),
        });
        await expect(confirm()).rejects.toMatchObject({ status: 409 });
        expect(repo.updateFinanceReviewDuplicateAssessment).toHaveBeenLastCalledWith('owner', candidateId, expect.objectContaining({
            duplicate_signals: ['reference_number', 'source'],
        }));
        expect(repo.confirmFinanceReviewCandidate).not.toHaveBeenCalled();
    });

    it('stops confirmation if the owned rule cannot be read', async () => {
        const error = new Error('Rule lookup failed');
        repo.findFinanceRule.mockResolvedValueOnce({ error });
        await expect(confirm()).rejects.toBe(error);
        expect(repo.updateFinanceReviewDuplicateAssessment).not.toHaveBeenCalled();
        expect(repo.confirmFinanceReviewCandidate).not.toHaveBeenCalled();
    });
});

it('retries a matching screenshot using its distinct reference before automatic confirmation', async () => {
    repo.listActiveFinanceSources.mockResolvedValue({ data: [
        { id: sourceId, name: 'Test Card', filename_aliases: [], ocr_aliases: [], is_archived: false },
    ] });
    repo.listActiveFinanceRules.mockResolvedValue({ data: [rule] });
    repo.listRuntimeFinanceSourceTemplates.mockResolvedValue({ data: [] });
    repo.listRuntimeFinanceFieldTemplates.mockResolvedValue({ data: [] });
    repo.listActiveFinancePayees.mockResolvedValue({ data: [] });
    repo.updateFinanceIntakeSourceEvidence.mockResolvedValue({});
    repo.updateFinanceReviewCandidate.mockResolvedValue({});
    repo.autoConfirmFinanceScreenshot.mockResolvedValue({ data: { confirmed: true } });

    await expect(resolveFinanceReviewCandidateForUser('owner', candidateId, 'retry', {}, day))
        .resolves.toEqual({ kind: 'success' });
    expect(repo.listFinanceDuplicateCandidates).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
        distinctReferences: true, referenceNumber: 'RIDE-002',
    }));
    expect(repo.updateFinanceReviewCandidate).toHaveBeenCalledExactlyOnceWith('owner', candidateId, expect.objectContaining({
        matched_rule_id: rule.id, duplicate_outcome: 'none',
    }));
    expect(repo.autoConfirmFinanceScreenshot).toHaveBeenCalledExactlyOnceWith('owner', candidateId);
});
