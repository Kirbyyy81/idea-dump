import { normalizeForeignAmount, normalizeForeignCurrency } from '@/lib/finance/transactions/foreignCurrency';
import type { FinanceNotificationField, FinanceNotificationPattern, FinanceNotificationPatternDefinition, FinanceNotificationExtractionTrace } from '@/lib/types';
import { normalizeFinanceNotificationText as normalize } from './normalization';
import { normalizeFinanceDate, toPositiveFinanceAmount, MAX_FINANCE_NOTES_LENGTH, MAX_FINANCE_MERCHANT_LENGTH } from '@/lib/finance/core/values';
import { toIsoDate } from '@/shared/date';

export const notificationFields: FinanceNotificationField[] = ['amount', 'direction', 'merchant', 'payee_name', 'transaction_date', 'reference_number', 'foreign_amount', 'foreign_currency', 'notes', 'category_id'];
export const moneyToken = '(?:RM|MYR)\\s*((?:\\d{1,3}(?:,\\d{3})+|\\d+)\\.\\d{2})(?!\\d|\\.\\d)';
export const dateToken = '(?:20\\d{2}-\\d{2}-\\d{2}|\\d{1,2}[/-]\\d{1,2}[/-]20\\d{2}|\\d{1,2}\\s+[A-Za-z]+\\s+20\\d{2})';
// The pattern can recognize an invalid amount without treating it as a domestic payment.
const foreignMoneyCapture = '[A-Z]{3}\\s*[+-]?[0-9](?:[0-9,.]*[0-9])?';
export function parseNotificationForeignMoney(value: string) {
    const match = /^([A-Z]{3})\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,4})?)$/i.exec(value.trim());
    const currency = normalizeForeignCurrency(match?.[1]);
    const amount = normalizeForeignAmount(match?.[2].replace(/,/g, ''));
    return currency && amount ? { foreign_currency: currency, foreign_amount: amount } : null;
}

export function notificationForeignMoneySpans(text: string) {
    return [...text.matchAll(new RegExp('\\b' + foreignMoneyCapture + '(?![\\w,]|\\.\\d)', 'gi'))]
        .filter(match => normalizeForeignCurrency(match[0].slice(0, 3)));
}

const kinds: Record<string, string> = {
    amount: '(?:RM|MYR)\\s*(?:\\d{1,3}(?:,\\d{3})+|\\d+)\\.\\d{2}(?!\\d|\\.\\d)',
    quoted_group: '(?:"[^\\s"“”][^"“”]{0,119}"|“[^\\s"“”][^"“”]{0,119}”)',
    foreign_money: foreignMoneyCapture,
    date: dateToken, time: '\\d{1,2}:\\d{2}\\s*(?:am|pm)',
    text: '.{1,500}?', reference: '[\\p{L}\\p{N}/@._-]{1,200}?',
    notes: `.{1,${MAX_FINANCE_NOTES_LENGTH}}`,
};
export function notificationDate(value: string): string | null {
    const iso = normalizeFinanceDate(value);
    if (iso) return iso;
    const numeric = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(value);
    if (numeric) return toIsoDate(+numeric[3], +numeric[2], +numeric[1]);
    const named = /^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/i.exec(value);
    const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
    return named ? toIsoDate(+named[3], months.indexOf(named[2].slice(0,3).toLowerCase())+1, +named[1]) : null;
}
export function validNotificationDefinition(input: unknown): input is FinanceNotificationPatternDefinition {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
    const d = input as FinanceNotificationPatternDefinition;
    if ('action' in d) return d.action === 'ignore' && d.version === 1 && d.trailing_sentence === true
        && Object.keys(d).length === 4 && Array.isArray(d.parts) && d.parts.length === 1
        && typeof d.parts[0] === 'string' && d.parts[0].length >= 4 && d.parts[0].length <= 120
        && !/[\u0000-\u001f]/.test(d.parts[0]) && normalize(d.parts[0]) === d.parts[0];
    if (Object.keys(d).some(k => !['version','parts','direction','trailing_sentence','match','fixed_merchant','category_id'].includes(k))
        || d.version !== 1 || !Array.isArray(d.parts) || d.parts.length < 1 || d.parts.length > 24
        || JSON.stringify(d).length > 4096 || (d.direction !== undefined && !['income','expense'].includes(d.direction))
        || (d.match !== undefined && d.match !== 'contains')
        || (d.trailing_sentence !== undefined && typeof d.trailing_sentence !== 'boolean')) return false;
    const seen = new Set<string>();
    const seenKinds = new Set<string>();
    let literalLength = 0;
    for (let i = 0; i < d.parts.length; i++) {
        const p = d.parts[i];
        if (typeof p === 'string') {
            if (!p || p.length > 120 || /[\u0000-\u001f]/.test(p)) return false;
            literalLength += p.length;
        } else {
            if (!p || Object.keys(p).some(k => !['kind','field'].includes(k)) || !Object.hasOwn(kinds,p.kind)) return false;
            if (seenKinds.has(p.kind)) return false;
            seenKinds.add(p.kind);
            if (p.kind === 'quoted_group' && ('field' in p || d.match || d.trailing_sentence)) return false;
            if (p.kind === 'foreign_money' && (p.field !== 'foreign_amount' || d.match)) return false;
            if (p.kind !== 'foreign_money' && p.field === 'foreign_amount') return false;
            if (p.kind === 'notes' && (p.field !== 'notes' || i !== d.parts.length - 1 || d.match || d.trailing_sentence)) return false;
            if (p.kind !== 'notes' && p.field === 'notes') return false;
            if (p.field && (typeof p.field !== 'string' || seen.has(p.field) || !notificationFields.includes(p.field)
                || (p.kind === 'amount' && p.field !== 'amount')
                || (p.kind === 'date' && p.field !== 'transaction_date')
                || (p.kind === 'time')
                || (p.kind === 'text' && !['merchant','payee_name'].includes(p.field))
                || (p.kind === 'reference' && p.field !== 'reference_number'))) return false;
            if (p.field) seen.add(p.field);
            if (i && typeof d.parts[i-1] !== 'string') return false;
        }
    }
    if ('fixed_merchant' in d) {
        const name = d.fixed_merchant;
        if (typeof name !== 'string' || !name || name !== name.trim() || name.length > MAX_FINANCE_MERCHANT_LENGTH
            || /[\u0000-\u001f\u007f]/.test(name) || d.match || d.trailing_sentence
            || !seen.has('amount') || seen.has('merchant') || seen.has('payee_name')) return false;
    }
    if ('category_id' in d && (!d.fixed_merchant || typeof d.category_id !== 'string'
        || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(d.category_id))) return false;
    if (seenKinds.has('foreign_money') && (!seen.has('amount') || !(d.fixed_merchant || seen.has('merchant') || seen.has('payee_name')))) return false;
    return (literalLength >= 4 || (d.match === 'contains' && d.parts.length === 1 && typeof d.parts[0] !== 'string' && d.parts[0].kind === 'date')) && literalLength <= 500 && !(seen.has('merchant') && seen.has('payee_name'));
}
function escape(value: string) { return value.replace(/[.*+?^{}()|[\]\\$]/g, '\\$&'); }
export function extractNotificationPattern(definition: FinanceNotificationPatternDefinition, raw: string) {
    if (!validNotificationDefinition(definition) || definition.action === 'ignore') return null;
    const text = normalize(raw);
    const captures = definition.parts.filter(p => typeof p !== 'string');
    const expression = (definition.match === 'contains' ? '\\b' : '^') + definition.parts.map(p => typeof p === 'string' ? escape(p) : '(' + kinds[p.kind] + ')').join('')
        + (definition.match === 'contains' ? '(?=[.!?, ]|$)' : definition.trailing_sentence ? '(?:[.!?](?: .*)?| .*)?$'
            : captures.some(p => p.kind === 'notes') ? '$' : '[.!?]?$');
    const match = new RegExp(expression, 'iu').exec(text);
    if (!match) return null;
    if (captures.some((part,index) => part.kind === 'notes' && match[index+1].trim().length > MAX_FINANCE_NOTES_LENGTH)) return null;
    const values: Partial<Record<FinanceNotificationField, string | number | null>> = {};
    captures.forEach((p, i) => {
        if (!p.field) return;
        const value = match[i+1].trim();
        if (p.kind === 'foreign_money') {
            const foreign = parseNotificationForeignMoney(value);
            values.foreign_amount = foreign?.foreign_amount ?? null;
            values.foreign_currency = foreign?.foreign_currency ?? null;
            return;
        }
        values[p.field] = p.kind === 'amount' ? toPositiveFinanceAmount(value.replace(/^(RM|MYR)\s*/i,'').replace(/,/g,''))
            : p.kind === 'date' ? notificationDate(value)
                : p.kind === 'reference' ? value.toUpperCase() : value;
    });
    if (definition.direction) values.direction = definition.direction;
    if (definition.fixed_merchant) values.merchant = definition.fixed_merchant;
    if (definition.category_id) values.category_id = definition.category_id;
    if ('merchant' in values) values.payee_name = null;
    else if ('payee_name' in values) values.merchant = null;
    return values;
}
function activeNotificationPatterns(patterns: FinanceNotificationPattern[], scope: {userId?: string; sourceId: string; sourcePackage: string}) {
    const eligible = patterns.filter(p => (p.source_package === '*' || p.source_package === scope.sourcePackage)
        && (p.user_id === null || (p.user_id === scope.userId && p.source_id === scope.sourceId)));
    const overrides = new Set(eligible.filter(p => p.user_id !== null).map(p => p.source_package+':'+p.format_key));
    return eligible.filter(p => (p.user_id !== null || !overrides.has(p.source_package+':'+p.format_key)) && p.is_active && p.evidence_valid);
}
export function matchesNotificationIgnoreRule(parts: string[], patterns: FinanceNotificationPattern[], scope: {userId?: string; sourceId: string; sourcePackage: string}) {
    const lines = parts.flatMap(part => part.split(/[\r\n]+/).map(line => normalize(line).toLowerCase()));
    return activeNotificationPatterns(patterns, scope).some(pattern => {
        if (pattern.definition.action !== 'ignore' || !validNotificationDefinition(pattern.definition)) return false;
        const prefix = (pattern.definition.parts[0] as string).toLowerCase();
        return lines.some(line => line.startsWith(prefix) && (line.length === prefix.length || /[\s.!?:,]/.test(line[prefix.length])));
    });
}
export function applyNotificationPatterns(raw: string, patterns: FinanceNotificationPattern[], scope: {userId?: string; sourceId: string; sourcePackage: string}) {
    const active = activeNotificationPatterns(patterns, scope);
    // Equal values keep the last matching revision. Retain explicit assignments
    // even when a more general pattern recognizes the same value.
    active.sort((a,b) => Number(Boolean(a.definition.fixed_merchant)) - Number(Boolean(b.definition.fixed_merchant)));
    const values: Partial<Record<FinanceNotificationField, string | number | null>> = {};
    const trace: FinanceNotificationExtractionTrace = { version: 1, fields: {}, conflicts: [] };
    for (const pattern of active) {
        const extracted = extractNotificationPattern(pattern.definition, raw);
        if (!extracted) continue;
        for (const field of notificationFields) {
            if (!(field in extracted)) continue;
            if (field in values && values[field] !== extracted[field]) {
                if (!trace.conflicts.includes(field)) trace.conflicts.push(field);
            } else {
                values[field] = extracted[field];
                trace.fields[field] = { pattern_id: pattern.id, revision: pattern.revision, learned: pattern.origin === 'learned' };
            }
        }
    }
    if (values.merchant && values.payee_name) trace.conflicts.push('merchant','payee_name');
    for (const field of trace.conflicts) { values[field] = null; delete trace.fields[field]; }
    return { values, trace };
}
