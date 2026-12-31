import type { FinanceCandidatePayload, FinanceOcrRule, FinanceNotificationPattern } from '@/lib/types';
import { compareFinanceParserRules, financeRuleMatches } from '@/lib/finance/core/ruleMatching';
import { normalizeFinanceNotificationText } from './normalization';

export function applyNotificationRules(payload: FinanceCandidatePayload, text: string, rules: FinanceOcrRule[], patterns: FinanceNotificationPattern[] = []) {
    const normalizedText = normalizeFinanceNotificationText(text).toLowerCase();
    const result = { ...payload, matched_rule_names: [] as string[] };
    if (payload.notification_extraction) result.notification_extraction = {
        ...payload.notification_extraction, fields: { ...payload.notification_extraction.fields },
        conflicts: [...payload.notification_extraction.conflicts],
    };
    const manualField = (field: 'direction' | 'merchant') => {
        if (!result.notification_extraction) return;
        delete result.notification_extraction.fields[field];
        result.notification_extraction.conflicts = result.notification_extraction.conflicts.filter(value => value !== field);
    };
    let matchedRuleId: string | null = null;
    // An explicit fixed merchant and its outputs take precedence over broad text rules.
    // Keep the pattern revision in the trace for the locked auto-confirmation check.
    const trace = payload.notification_extraction;
    const fixedField = (field: 'merchant' | 'direction') => patterns.some(pattern =>
        pattern.definition.fixed_merchant && pattern.id === trace?.fields[field]?.pattern_id);
    let categoryAssigned = Boolean(payload.category_id);
    let directionAssigned = fixedField('direction') || trace?.conflicts.includes('direction');
    let merchantAssigned = fixedField('merchant') || trace?.conflicts.includes('merchant');
    for (const rule of rules.filter(rule => rule.is_active && rule.source === 'manual').sort(compareFinanceParserRules)) {
        if (!financeRuleMatches(rule, normalizedText, payload.merchant || payload.payee_name)) continue;
        if (rule.source_id && rule.source_id !== payload.source_id) continue;
        if (rule.auto_created_at && payload.direction && rule.direction && rule.direction !== payload.direction) continue;
        matchedRuleId ??= rule.id;
        result.matched_rule_names.push(rule.name);
        if (rule.category_id && !categoryAssigned) {
            result.category_id = rule.category_id;
            result.category_assignment = { origin: 'manual', rule_id: rule.id };
            categoryAssigned = true;
        }
        if (rule.direction && !directionAssigned) { result.direction = rule.direction; manualField('direction'); directionAssigned = true; }
        if (rule.match_type === 'merchant_alias' && !merchantAssigned) { result.merchant = rule.name; manualField('merchant'); merchantAssigned = true; }
    }
    return { payload: result, matched_rule_id: matchedRuleId };
}
