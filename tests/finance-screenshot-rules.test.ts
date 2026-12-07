import { describe, expect, it } from 'vitest';
import { parseFinanceRuleCreate, parseFinanceRuleUpdate } from '@/lib/finance/core/schemas';
import { usesDistinctFinanceReferences } from '@/lib/finance/core/ruleMatching';
import { applyNotificationRules } from '@/lib/finance/notifications/rules';
import { parseFinanceText } from '@/lib/finance/ocr/parser';
import type { FinanceOcrRule, FinanceOcrSource } from '@/lib/types';

const wallet: FinanceOcrSource = { id: 'wallet', name: 'TnG', filename_aliases: [], ocr_aliases: ['touch n go'], is_archived: false };
const card: FinanceOcrSource = { id: 'card', name: 'TnG Card', filename_aliases: [], ocr_aliases: [], is_archived: false };
const railRule: FinanceOcrRule = {
    id: 'rail', name: 'Rail fares', source: 'screenshot', match_type: 'screenshot_text',
    pattern: 'Transaction Type Usage', screenshot_markers: ['40_KVMRT', 'KJ LINE', 'PARAMOUNT LRT'],
    source_id: card.id, category_id: 'transport', merchant_name: 'Rapid KL', direction: 'expense',
    priority: 100, is_active: true, auto_created_at: null, created_at: '2026-12-03',
};
const tollRule: FinanceOcrRule = {
    id: 'toll', name: 'Toll Payment', source: 'manual', match_type: 'exact_phrase',
    pattern: 'PayDirect Toll', source_id: wallet.id, category_id: 'transport', direction: 'expense',
    priority: 100, is_active: true, auto_created_at: null, created_at: '2026-11-25',
};
const receipt = (type: string, marker: string) => [
    'Details', 'Touch n Go', 'Date 27/11/2026', 'Amount -RM 3.30', type, marker,
].join('\n');

describe('configurable screenshot rules', () => {
    it.each([
        'Entry Loc MUZIUM NEGARA STATION 15\nEntry SP 40_kvmrt',
        'Entry Loc BUKIT BINTANG STATION 18\nExit Loc KJ LINE',
        'Entry Loc PARAMOUNT LRT SMC98',
    ])('applies source, category and merchant with the matching marker %j', marker => {
        const text = receipt('Transaction Type\n    Usage', marker);
        expect(parseFinanceText(text, [], [wallet, card]).payload).toMatchObject({ source_id: wallet.id, merchant: 'Details' });

        const result = parseFinanceText(text, [tollRule, railRule], [wallet, card]);
        expect(result.matchedRuleId).toBe(railRule.id);
        expect(result.payload).toMatchObject({
            source_id: card.id, merchant: 'Rapid KL', category_id: 'transport', direction: 'expense',
            payee_id: null, payee_name: null, amount: 3.3, transaction_date: '2026-11-27',
            matched_rule_names: ['Rail fares'], category_assignment: { origin: 'manual', rule_id: railRule.id },
        });
        expect(result.sourceDetectionSignals).toContainEqual(expect.objectContaining({ kind: 'rule_match', source_id: card.id }));
    });

    it('applies the configured outputs and preserves priority when screenshot rules overlap', () => {
        const preferred = { ...railRule, id: 'preferred', priority: 50, merchant_name: 'Rail operator', category_id: 'other', source_id: wallet.id };
        const result = parseFinanceText(receipt('Transaction Type Usage', 'Entry SP 40_KVMRT'), [railRule, preferred], [wallet, card]);
        expect(result.matchedRuleId).toBe(preferred.id);
        expect(result.payload).toMatchObject({ source_id: wallet.id, category_id: 'other', merchant: 'Rail operator' });
    });

    it('isolates rail matches from unrelated card usage, archived targets and notifications', () => {
        const railText = receipt('Transaction Type Usage', 'Entry SP 40_KVMRT');
        const parking = parseFinanceText(receipt('Transaction Type Usage', 'Entry Loc Car park'), [railRule], [wallet, card]);
        expect(parking.matchedRuleId).toBeNull();
        const otherType = parseFinanceText(receipt('Transaction Type Reload', '40_KVMRT'), [railRule], [wallet, card]);
        expect(otherType.matchedRuleId).toBeNull();
        const archived = parseFinanceText(railText, [railRule], [wallet, { ...card, is_archived: true }]);
        expect(archived.matchedRuleId).toBeNull();
        const disabled = parseFinanceText(railText, [{ ...railRule, is_active: false }], [wallet, card]);
        expect(disabled.matchedRuleId).toBeNull();
        const notification = applyNotificationRules(parking.payload, railText, [railRule]);
        expect(notification.matched_rule_id).toBeNull();
        expect(notification.payload).toMatchObject({ source_id: wallet.id, category_id: null });
    });

    it('keeps the existing PayDirect Toll rule for screenshots and notifications', () => {
        const text = receipt('Transaction Type PayDirect Toll', '40_KVMRT');
        const result = parseFinanceText(text, [railRule, tollRule], [wallet, card]);
        expect(result.matchedRuleId).toBe(tollRule.id);
        expect(result.payload).toMatchObject({
            source_id: wallet.id, category_id: 'transport', merchant: 'Details', matched_rule_names: ['Toll Payment'],
        });
        expect(applyNotificationRules(result.payload, text, [railRule, tollRule]).matched_rule_id).toBe(tollRule.id);
    });

    it('validates screenshot fields and lets updates omit or clear optional settings', () => {
        const input = { name: 'Rail fares', match_type: 'screenshot_text', pattern: 'Usage', screenshot_markers: ['  KJ LINE  '], merchant_name: 'Rapid KL' };
        expect(parseFinanceRuleCreate(input)).toMatchObject({ data: { screenshot_markers: ['KJ LINE'], merchant_name: 'Rapid KL' } });
        expect(parseFinanceRuleCreate({ ...input, screenshot_markers: [' '] })).toHaveProperty('error');
        expect(parseFinanceRuleCreate({ ...input, screenshot_markers: Array(13).fill('station') })).toHaveProperty('error');
        expect(parseFinanceRuleCreate({ ...input, merchant_name: ['Rapid KL'] })).toHaveProperty('error');
        const id = '52000000-0000-4000-8000-000000000001';
        expect(parseFinanceRuleUpdate({ id, is_active: false })).not.toHaveProperty('data.updates.merchant_name');
        expect(parseFinanceRuleUpdate({ id, screenshot_markers: [], merchant_name: null })).toMatchObject({
            data: { updates: { screenshot_markers: [], merchant_name: null } },
        });
        expect(parseFinanceRuleCreate({ ...input, distinct_references: true })).toMatchObject({
            data: { distinct_references: true },
        });
        expect(parseFinanceRuleUpdate({ id, distinct_references: false })).toMatchObject({
            data: { updates: { distinct_references: false } },
        });
        expect(parseFinanceRuleUpdate({ id, distinct_references: 'true' })).toEqual({
            error: 'Choose whether to use distinct references',
        });
    });
});

describe('distinct references are scoped to the saved screenshot rule', () => {
    const rule = { ...railRule, distinct_references: true };
    const ride = { source_id: card.id, merchant: ' rapid  KL ', direction: 'expense' } as const;

    it('matches the normalized merchant and accepts rules with either a matching or unspecified direction', () => {
        expect(usesDistinctFinanceReferences(rule, ride)).toBe(true);
        expect(usesDistinctFinanceReferences({ ...rule, direction: null }, ride)).toBe(true);
    });

    it.each([
        undefined,
        { ...rule, distinct_references: false },
        { ...rule, is_active: false },
        { ...rule, source: 'manual' as const },
        { ...rule, source_id: null },
        { ...rule, source_id: wallet.id },
        { ...rule, direction: 'income' as const },
        { ...rule, merchant_name: null },
        { ...rule, merchant_name: 'Another operator' },
    ])('uses normal duplicate checks outside the rule scope for %j', scopedRule => {
        expect(usesDistinctFinanceReferences(scopedRule, ride)).toBe(false);
    });
});
