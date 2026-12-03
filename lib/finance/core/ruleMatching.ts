import type { FinanceOcrRule } from '@/lib/types';
import { normalizeFinanceMerchantKey } from '@/lib/finance/ocr/normalizer';

export function financeRuleMatches(rule: FinanceOcrRule, text: string, merchant: string | null) {
    const pattern = rule.pattern.trim().toLowerCase();
    if (!pattern) return false;
    if (rule.match_type === 'screenshot_text') {
        const compactText = text.replace(/\s+/g, ' ');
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
