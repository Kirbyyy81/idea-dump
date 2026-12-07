import type { FinanceOcrRule } from '@/lib/types';
import { normalizeFinanceMerchantKey } from '@/lib/finance/ocr/normalizer';

export function financeRuleMatches(rule: FinanceOcrRule, text: string, merchant: string | null) {
    const pattern = rule.pattern.trim().toLowerCase();
    if (!pattern) return false;
    if (rule.match_type === 'screenshot_text') {
        const compactText = text.toLowerCase().replace(/\s+/g, ' ');
        const markers = rule.screenshot_markers ?? [];
        return compactText.includes(pattern.replace(/\s+/g, ' '))
            && (markers.length === 0 || markers.some(marker => {
                const phrase = marker.trim().toLowerCase().replace(/\s+/g, ' ');
                return phrase && compactText.includes(phrase);
            }));
    }
    if (rule.match_type === 'merchant_alias') {
        if (rule.auto_created_at) {
            return Boolean(
                merchant
                && normalizeFinanceMerchantKey(merchant) === normalizeFinanceMerchantKey(rule.pattern)
            );
        }
        return Boolean(merchant?.toLowerCase().includes(pattern));
    }
    return text.includes(pattern);
}

type FinanceReferenceRule = Pick<FinanceOcrRule, 'source' | 'is_active' | 'distinct_references' | 'source_id' | 'merchant_name' | 'direction'>;

export function usesDistinctFinanceReferences(rule: FinanceReferenceRule | undefined, entry: {
    source_id: string | null;
    merchant: string | null;
    direction: FinanceOcrRule['direction'];
}) {
    if (!rule?.distinct_references || !rule.is_active || rule.source !== 'screenshot'
        || !rule.source_id || rule.source_id !== entry.source_id
        || (rule.direction && rule.direction !== entry.direction)) return false;
    const merchantKey = normalizeFinanceMerchantKey(rule.merchant_name);
    return merchantKey !== '' && merchantKey === normalizeFinanceMerchantKey(entry.merchant);
}

const matchTypeRank: Record<FinanceOcrRule['match_type'], number> = {
    screenshot_text: -1,
    exact_phrase: 0,
    merchant_alias: 1,
    keyword: 2,
    account_hint: 3,
};

export function compareFinanceParserRules(left: FinanceOcrRule, right: FinanceOcrRule) {
    return left.priority - right.priority
        || matchTypeRank[left.match_type] - matchTypeRank[right.match_type]
        || Number(left.source === 'learning') - Number(right.source === 'learning')
        || left.created_at.localeCompare(right.created_at)
        || left.id.localeCompare(right.id);
}
