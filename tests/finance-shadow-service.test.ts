import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFinanceRuleForUser, getFinanceRuleSettings, updateFinanceRuleForUser, deleteFinanceRuleForUser } from '@/lib/finance/core/service';
import type { FinanceRuleInput } from '@/lib/finance/core/schemas';

const mocks = vi.hoisted(() => ({
    listFinanceRules: vi.fn(), findFinanceRule: vi.fn(), updateFinanceRule: vi.fn(), deleteFinanceRule: vi.fn(), getFinanceLearningSummary: vi.fn(),
    listFinanceShadowRules: vi.fn(), listFinanceShadowRuleSources: vi.fn(),
    createFinanceRule: vi.fn(), getOwnedFinanceSource: vi.fn(), getOwnedFinanceCategory: vi.fn(),
}));
vi.mock('@/lib/finance/core/repository', async (original) => ({
    ...await original<typeof import('@/lib/finance/core/repository')>(), ...mocks,
}));

beforeEach(() => {
    vi.clearAllMocks();
    mocks.listFinanceRules.mockResolvedValue({ data: [], error: null });
    mocks.getFinanceLearningSummary.mockResolvedValue({ data: { availability: 'never_run' }, error: null });
    mocks.listFinanceShadowRules.mockResolvedValue({ data: [], count: 0, error: null });
});

describe('owned screenshot rule settings', () => {
    const input: FinanceRuleInput = {
        name: 'Rail fares', match_type: 'screenshot_text', pattern: 'Transaction Type Usage', screenshot_markers: ['40_KVMRT'],
        merchant_name: 'Rapid KL', source_id: 'card', category_id: 'transport', direction: 'expense', priority: 100,
    };
    const saved = { ...input, source: 'screenshot', is_active: true, id: 'rail' };

    beforeEach(() => {
        mocks.getOwnedFinanceSource.mockResolvedValue({ is_archived: false });
        mocks.getOwnedFinanceCategory.mockResolvedValue({ is_archived: false });
        mocks.createFinanceRule.mockResolvedValue({ data: saved, error: null });
        mocks.findFinanceRule.mockResolvedValue({ data: saved, error: null });
        mocks.updateFinanceRule.mockResolvedValue({ data: saved, error: null });
    });

    it('stores screenshot-specific results after checking scope and ownership', async () => {
        await expect(createFinanceRuleForUser('verified-user', input)).resolves.toMatchObject({
            source: 'screenshot', merchant_name: 'Rapid KL', screenshot_markers: ['40_KVMRT'],
        });
        expect(mocks.getOwnedFinanceSource).toHaveBeenCalledWith('verified-user', 'card');
        expect(mocks.getOwnedFinanceCategory).toHaveBeenCalledWith('verified-user', 'transport');
        expect(mocks.createFinanceRule).toHaveBeenCalledWith('verified-user', { ...input, source: 'screenshot', is_active: true });
        mocks.getOwnedFinanceSource.mockResolvedValueOnce(null);
        await expect(createFinanceRuleForUser('verified-user', input)).rejects.toMatchObject({ status: 404 });
    });

    it('preserves omitted outputs and permits explicit updates without changing where the rule applies', async () => {
        await updateFinanceRuleForUser('verified-user', { id: 'rail', updates: { is_active: false } });
        expect(mocks.updateFinanceRule).toHaveBeenCalledWith('verified-user', 'rail', { is_active: false });
        await updateFinanceRuleForUser('verified-user', { id: 'rail', updates: {
            screenshot_markers: [], merchant_name: null, source_id: null, category_id: 'other', direction: null,
        } });
        expect(mocks.updateFinanceRule).toHaveBeenLastCalledWith('verified-user', 'rail', {
            screenshot_markers: [], merchant_name: null, source_id: null, category_id: 'other', direction: null,
        });
        await expect(updateFinanceRuleForUser('verified-user', { id: 'rail', updates: { match_type: 'keyword' } }))
            .rejects.toThrow('Create a new rule to change where it applies');
    });

    it('rejects screenshot-specific fields on a normal rule and requires a result', async () => {
        await expect(createFinanceRuleForUser('verified-user', { ...input, match_type: 'exact_phrase' }))
            .rejects.toThrow('Merchant overrides and screenshot markers require a screenshot rule');
        await expect(createFinanceRuleForUser('verified-user', {
            ...input, source_id: null, category_id: null, direction: null, merchant_name: null,
        })).rejects.toThrow('Choose at least one result for this rule');
        expect(mocks.createFinanceRule).not.toHaveBeenCalled();
    });

    it.each([{ source_id: null }, { merchant_name: null }])('requires a source and merchant for distinct references (%j)', missing => {
        return expect(createFinanceRuleForUser('verified-user', { ...input, ...missing, distinct_references: true }))
            .rejects.toThrow('Set a source and merchant to use distinct references');
    });

    it('requires explicit opt-out before clearing the scoped source', async () => {
        mocks.findFinanceRule.mockResolvedValueOnce({ data: { ...saved, distinct_references: true } });
        await expect(updateFinanceRuleForUser('verified-user', { id: 'rail', updates: { source_id: null } }))
            .rejects.toThrow('Set a source and merchant to use distinct references');
        mocks.findFinanceRule.mockResolvedValueOnce({ data: { ...saved, distinct_references: true } });
        await updateFinanceRuleForUser('verified-user', { id: 'rail', updates: { source_id: null, distinct_references: false } });
        expect(mocks.updateFinanceRule).toHaveBeenCalledExactlyOnceWith('verified-user', 'rail', {
            source_id: null, distinct_references: false,
        });
    });
});

describe('shadow rule failure isolation', () => {
    it('rejects modifications and deletion of owned retired rules', async () => {
        mocks.findFinanceRule.mockResolvedValue({ data: { id: 'legacy', source: 'learning' } });
        await expect(updateFinanceRuleForUser('verified-user', { id: 'legacy', updates: { is_active: true } })).rejects.toMatchObject({ status: 410 });
        await expect(deleteFinanceRuleForUser('verified-user', 'legacy')).rejects.toMatchObject({ status: 410 });
        expect(mocks.updateFinanceRule).not.toHaveBeenCalled();
        expect(mocks.deleteFinanceRule).not.toHaveBeenCalled();
        expect(mocks.findFinanceRule).toHaveBeenCalledWith('verified-user', 'legacy');
    });
    it('loads using the verified owner and skips source lookup for an empty list', async () => {
        const result = await getFinanceRuleSettings('verified-user');
        expect(mocks.listFinanceShadowRules).toHaveBeenCalledWith('verified-user');
        expect(mocks.listFinanceShadowRuleSources).not.toHaveBeenCalled();
        expect(result.shadow_rules).toEqual({ availability: 'available', total: 0, rules: [] });
    });

    it.each(['returned', 'thrown'])('keeps rules and learning available on %s shadow failure', async (kind) => {
        if (kind === 'returned') mocks.listFinanceShadowRules.mockResolvedValue({ error: new Error('private') });
        else mocks.listFinanceShadowRules.mockRejectedValue(new Error('private'));
        const result = await getFinanceRuleSettings('verified-user');
        expect(result).toEqual({ rules: [], learning: { availability: 'never_run' },
            shadow_rules: { availability: 'unavailable' } });
    });

    it('keeps shadow details available when aggregate learning fails', async () => {
        mocks.getFinanceLearningSummary.mockRejectedValue(new Error('private'));
        const result = await getFinanceRuleSettings('verified-user');
        expect(result.learning).toEqual({ availability: 'unavailable' });
        expect(result.shadow_rules.availability).toBe('available');
    });

    it('fails closed if source lookup fails and never leaks the provider error', async () => {
        mocks.listFinanceShadowRules.mockResolvedValue({ data: [{ scope_source_id: 'source-1' }], count: 1, error: null });
        mocks.listFinanceShadowRuleSources.mockResolvedValue({ error: new Error('private') });
        const result = await getFinanceRuleSettings('verified-user');
        expect(mocks.listFinanceShadowRuleSources).toHaveBeenCalledWith('verified-user', ['source-1']);
        expect(result.shadow_rules).toEqual({ availability: 'unavailable' });
        expect(JSON.stringify(result)).not.toContain('private');
    });
});
