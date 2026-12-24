import type { FinanceScreenshotReviewInput } from '@/lib/types';
import type { parseFinanceText } from './parser';

// Run before duplicate assessment on both first intake and Retry. Leave parser
// baselines intact so accepting a suggestion cannot manufacture new corrections.
export async function applyScreenshotReviewSuggestions(
    parsed: ReturnType<typeof parseFinanceText>,
    userId: string,
    text: string,
    lookup: (input: FinanceScreenshotReviewInput) => Promise<unknown>,
) {
    const p = parsed.payload;
    if (!p.source_id || parsed.matchedRuleId || p.payee_id || p.payee_name || p.receipt_processing?.conflicts.length
        || p.parser_template_evaluations?.some(e => ['merchant', 'direction', 'payee_name'].includes(e.field_name)
            && ['applied', 'conflict', 'invalid_output'].includes(e.outcome))) return;

    const baseline = p.parser_template_baseline?.merchant;
    const data = await lookup({
        p_user_id: userId, p_source_id: p.source_id, p_format: p.receipt_processing?.format ?? 'unknown',
        p_text: text, p_merchant: p.merchant ?? (typeof baseline === 'string' ? baseline : null), p_direction: p.direction,
    });
    if (!data || typeof data !== 'object') return;
    const fields: ('merchant' | 'direction')[] = [];
    if ('merchant' in data && typeof data.merchant === 'string' && data.merchant.trim()
        && data.merchant.length <= 500 && data.merchant !== p.merchant) {
        p.merchant = data.merchant;
        fields.push('merchant');
    }
    if ('direction' in data && (data.direction === 'income' || data.direction === 'expense')
        && data.direction !== p.direction) {
        p.direction = data.direction;
        fields.push('direction');
    }
    if (fields.length) p.screenshot_suggestions = fields;
}
