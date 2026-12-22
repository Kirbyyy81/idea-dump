import { describe, expect, it, vi } from 'vitest';
const repo = vi.hoisted(() => ({
    getScreenshotReviewSuggestions: vi.fn().mockResolvedValue(null),
    findFinanceReviewCandidate: vi.fn(), updateFinanceReviewCandidate: vi.fn(), updateFinanceIntakeSourceEvidence: vi.fn().mockResolvedValue({ error: null }),
    listActiveFinanceSources: vi.fn(), listRuntimeFinanceSourceTemplates: vi.fn().mockResolvedValue({ data: [] }),
    listRuntimeFinanceFieldTemplates: vi.fn().mockResolvedValue({ data: [] }), listActiveFinanceRules: vi.fn().mockResolvedValue({ data: [] }),
    listActiveFinancePayees: vi.fn().mockResolvedValue({ data: [] }),
    autoConfirmFinanceScreenshot: vi.fn().mockResolvedValue({ data: { confirmed: false }, error: null }),
}));
vi.mock('@/lib/finance/core/repository', () => repo);
vi.mock('@/lib/finance/transactions/duplicates', () => ({
    assessFinanceDuplicate: vi.fn().mockResolvedValue({ outcome: 'none', matchedTransactionId: null, score: 0, signals: [], explanation: '' }),
    financeDuplicateColumns: vi.fn().mockReturnValue({ duplicate_outcome: 'none' }),
}));
import { resolveFinanceReviewCandidateForUser } from '@/lib/finance/core/service';

describe('review retry preserves receipt classification', () => {
    it.each([true, false])('reparses with the original classified evidence: %s', async (classified) => {
        const processing = classified ? { format: 'ryt_shared_v1', detector_version: 1, failed_regions: [], conflicts: ['amount'] } : undefined;
        repo.findFinanceReviewCandidate.mockResolvedValue({ data: {
            id: 'candidate', intake_item_id: 'intake', status: 'pending', payload: {},
            intake: { original_filename: 'receipt.png', ocr_normalized_text: 'Ryt Bank\nRM 17.25\n9 Sep 2026\nRecipient\nSYNTHETIC CORNER SHOP', receipt_processing: processing },
        } });
        repo.listActiveFinanceSources.mockResolvedValue({ data: [{ id: '11111111-1111-4111-8111-111111111111', name: 'Ryt Bank', filename_aliases: [], ocr_aliases: [], is_archived: false }] });
        repo.updateFinanceReviewCandidate.mockImplementation(async (_user, _candidate, update) => ({ data: { id: 'candidate', ...update } }));
        repo.listActiveFinanceRules.mockResolvedValue({ data: [{ id: 'legacy', source: 'learning', is_active: true, match_type: 'keyword', pattern: 'Ryt Bank', name: 'Retired', category_id: 'old-category', direction: 'income', priority: 1, created_at: '2026-01-01' }] });
        const result = await resolveFinanceReviewCandidateForUser('user', 'candidate', 'retry', {}, '2026-09-09');
        expect(result.kind).toBe('candidate');
        const payload = repo.updateFinanceReviewCandidate.mock.calls.at(-1)![2].payload;
        expect(payload.category_id).toBeNull();
        expect(payload.matched_rule_names).toEqual([]);
        expect(payload.amount).toBe(classified ? null : 17.25);
        expect(payload.receipt_processing).toEqual(processing);
        expect(payload.payee_name).toBe('SYNTHETIC CORNER SHOP');
    });
});

it('returns success when screenshot Retry finds a category and complete details', async () => {
    repo.findFinanceReviewCandidate.mockResolvedValue({ data: {
        id: 'candidate', intake_item_id: 'intake', status: 'pending', payload: {},
        intake: { ocr_normalized_text: 'RM 17.25\n9 Sep 2026\nSYNTHETIC CORNER SHOP' },
    } });
    repo.autoConfirmFinanceScreenshot.mockResolvedValueOnce({ data: { confirmed: true }, error: null });
    expect(await resolveFinanceReviewCandidateForUser('user', 'candidate', 'retry', {}, '2026-09-09')).toEqual({ kind: 'success' });
    expect(repo.autoConfirmFinanceScreenshot).toHaveBeenCalledWith('user', 'candidate');
});

it('applies corrections to screenshot Retry only after identifying the source and respects manual rules', async () => {
    const text = 'Points overview\nReason for credit\nCity Rewards\nExample Wallet';
    repo.findFinanceReviewCandidate.mockResolvedValue({ data: {
        id: 'candidate', intake_item_id: 'intake', status: 'pending', payload: {},
        intake: { source: 'screenshot', ocr_normalized_text: text },
    } });
    repo.updateFinanceReviewCandidate.mockImplementation(async (_user, _candidate, update) => ({ data: { id: 'candidate', ...update } }));
    repo.getScreenshotReviewSuggestions.mockClear().mockResolvedValue({ merchant: 'City Rewards', direction: 'income' });
    repo.listActiveFinanceRules.mockResolvedValue({ data: [] });
    repo.listActiveFinanceSources.mockResolvedValue({ data: [] });
    const retry = () => resolveFinanceReviewCandidateForUser('owner', 'candidate', 'retry', {}, '2026-12-19');
    const payload = () => repo.updateFinanceReviewCandidate.mock.calls.at(-1)![2].payload;
    await retry();
    expect(repo.getScreenshotReviewSuggestions).not.toHaveBeenCalled();
    repo.listActiveFinanceSources.mockResolvedValue({ data: [{ id: 'wallet', name: 'Example Wallet', is_archived: false }] });
    await retry();
    expect(repo.getScreenshotReviewSuggestions).toHaveBeenCalledWith(expect.objectContaining({
        p_user_id: 'owner', p_source_id: 'wallet', p_text: text,
    }));
    expect(payload()).toMatchObject({ merchant: 'City Rewards', direction: 'income', screenshot_suggestions: ['merchant', 'direction'] });
    repo.listActiveFinanceRules.mockResolvedValue({ data: [{ id: 'manual', name: 'Manual', source: 'screenshot',
        match_type: 'screenshot_text', pattern: 'Points overview', merchant_name: 'My Wallet', direction: 'expense', is_active: true }] });
    await retry();
    expect(repo.getScreenshotReviewSuggestions).toHaveBeenCalledTimes(1);
    expect(payload()).toMatchObject({ merchant: 'My Wallet', direction: 'expense' });
    expect(payload().screenshot_suggestions).toBeUndefined();
});
