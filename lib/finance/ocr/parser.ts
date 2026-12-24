import { financeRuleMatches, compareFinanceParserRules } from '@/lib/finance/core/ruleMatching';
import { isRytPartyNoise, rytTransactionText } from '@/lib/finance/ocr/receiptFormat';
import { hasReceiptToday, screenshotFilenameDate } from '@/lib/finance/ocr/receiptPatterns';
import {
    FinanceCandidatePayload,
    FinanceReceiptProcessing,
    FinanceOcrFieldTemplate,
    FinanceOcrPayee,
    FinanceOcrRule,
    FinanceOcrSource,
    FinanceOcrSourceTemplate,
    FinanceParserTemplateField,
    FinanceTransactionDirection,
} from '@/lib/types';
import { FINANCE_V1_CURRENCY } from '@/lib/finance/core/constants';
import { applyFinanceCriticalFieldTemplates } from '@/lib/finance/ocr/fieldTemplates';
import { normalizeFinancePayeeKey } from '@/lib/finance/ocr/normalizer';
import { extractFinanceReferenceNumber } from '@/lib/finance/ocr/reference';
import {
    extractFinanceRecipientReference,
    mergeFinanceRecipientReferenceIntoNotes,
} from '@/lib/finance/ocr/recipientReference';
import { detectFinanceSource } from '@/lib/finance/ocr/sourceDetection';
import { toIsoDate } from '@/shared/date';

interface ParsedCandidate {
    confidence: number;
    matchedRuleId: string | null;
    payload: FinanceCandidatePayload;
    sourceDetectionSignals: ReturnType<typeof detectFinanceSource>['signals'];
}

const ignoredMerchantTerms = [
    'transaction',
    'successful',
    'receipt',
    'reference',
    'available balance',
    'current balance',
    'amount',
    'date',
    'time',
];

function parseAmount(lines: string[]) {
    const candidates: Array<{ amount: number; score: number }> = [];
    const hasPaidAmount = lines.some(line => /\byou paid\b/i.test(line) && /\d\.\d{2}/.test(line));
    for (const line of lines) {
        const matches = line.matchAll(/\d[\d,]*(?:\.(\d{2}))?/g);
        const lower = line.toLowerCase();
        for (const match of matches) {
            const cents = match[1];
            if (cents === undefined) continue;
            // Keep the rightmost valid amount when OCR inserts extra digits or commas.
            const groups = match[0].slice(0, -3).split(',');
            let first = groups.length - 1;
            while (first > 0 && groups[first].length === 3 && groups[first - 1].length > 0) first -= 1;
            const whole = groups.slice(first);
            if (whole.length > 1) whole[0] = whole[0].slice(-3);
            if (!whole[0]) continue;
            const amount = Number(`${whole.join('')}.${cents}`);
            if (!Number.isFinite(amount) || amount <= 0) continue;
            let score = /(?:amount|total|paid|payment|purchase|transfer)/.test(lower) ? 3 : 1;
            if (/(?:balance|available|limit)/.test(lower)) score -= 3;
            if (hasPaidAmount && /\btotal rewards?\b/.test(lower)) score -= 3;
            if (first === 0 && whole[0] === groups[0]) {
                let prefixEnd = match.index;
                while (prefixEnd > 0 && /\s/.test(line[prefixEnd - 1])) prefixEnd -= 1;
                if (lower.slice(Math.max(0, prefixEnd - 2), prefixEnd) === 'rm'
                    || lower.slice(Math.max(0, prefixEnd - 3), prefixEnd) === 'myr') score += 1;
            }
            candidates.push({ amount, score });
        }
    }

    return candidates.sort((a, b) => b.score - a.score)[0]?.amount ?? null;
}

function parseTransactionDate(text: string) {
    const iso = text.match(/\b(20\d{2})[-/.](0?[1-9]|1[0-2])[-/.]([0-2]?\d|3[01])\b/);
    if (iso) return toIsoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));

    const local = text.match(/\b([0-2]?\d|3[01])[-/.](0?[1-9]|1[0-2])[-/.](20\d{2})\b/);
    if (local) return toIsoDate(Number(local[3]), Number(local[2]), Number(local[1]));

    const named = text.match(/\b([0-2]?\d|3[01])\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(20\d{2})\b/i);
    if (!named) return null;
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    return toIsoDate(Number(named[3]), months.indexOf(named[2].slice(0, 3).toLowerCase()) + 1, Number(named[1]));
}

function parseDirection(text: string): FinanceTransactionDirection | null {
    const lower = text.toLowerCase();
    if (/(?:received|credited|credit to|incoming|salary|cashback|refund)/.test(lower)) return 'income';
    if (/(?:-\s*(?:rm|myr)\s*\d|paid from|paid|payment|purchase|debited|debit from|spent|merchant|transfer to|\bto\s+[a-z])/i.test(lower)) return 'expense';
    return null;
}

function cleanParty(value: string) {
    return value
        .replace(/\s{2,}/g, ' ')
        .trim();
}

function validParty(value: string) {
    const lower = value.toLowerCase();
    return value.length >= 2
        && value.length <= 500
        && !ignoredMerchantTerms.some((term) => lower.includes(term));
}

const merchantLabel = /^(?:merchant|pay\s+to)\b/i;
const plainMerchantLabel = /^merchant\b(?![\s:.-]*(?:name|location|id|identifier|address|category|code|number|details)\b)/i;
const detailsHeading = /\bdetails[\s\p{P}\p{S}]*$/iu;

function cleanMerchant(value: string) {
    return cleanParty(value).replace(/^[\s:©®™¢§►◉●□<>|=-]+/u, '');
}

function labeledPartyValue(
    lines: string[],
    pattern: RegExp,
    kind: 'merchant' | 'payee',
) {
    const clean = kind === 'merchant' ? cleanMerchant : cleanParty;
    for (let index = 0; index < lines.length; index += 1) {
        const match = pattern.exec(lines[index]);
        if (!match) continue;
        const sameLine = clean(lines[index].slice(match[0].length).replace(/^\s*[:\-]?/, ''));
        if (kind === 'merchant' && detailsHeading.test(sameLine)) continue;
        if (validParty(sameLine)) return sameLine;

        for (let nextIndex = index + 1; nextIndex < lines.length && nextIndex <= index + 2; nextIndex += 1) {
            const nextLine = clean(lines[nextIndex] || '');
            if (!nextLine) continue;
            if (/^(?:amount|total|date|time|merchant|pay to|payee|recipient|sender|reference|ref|available balance|current balance)\b/i.test(nextLine)) break;
            if (kind === 'merchant' && detailsHeading.test(nextLine)) break;
            if (validParty(nextLine)) return nextLine;
        }
    }
    return null;
}

function fallbackParty(lines: string[]) {
    return lines
        .map(cleanParty)
        .find((line) => {
            const lower = line.toLowerCase();
            return line.length >= 3
                && line.length <= 60
                && !merchantLabel.test(cleanMerchant(line))
                && /[a-z]/i.test(line)
                && !/\d{2,}/.test(line)
                && !ignoredMerchantTerms.some((term) => lower.includes(term));
        }) ?? null;
}

function matchSavedPayee(value: string | null, payees: FinanceOcrPayee[]) {
    const key = normalizeFinancePayeeKey(value);
    if (!key) return null;
    return payees.find((payee) => (
        !payee.is_archived
        && (payee.normalized_name || normalizeFinancePayeeKey(payee.name)) === key
    )) || null;
}

function tripLocation(lines: string[], side: 'entry' | 'exit') {
    const label = new RegExp('^' + side + '\\s+Loc(?:ation)?\\b[\\s:]*', 'i');
    const provider = new RegExp('^' + side + '\\s+SP\\b', 'i');
    const start = lines.findIndex(line => label.test(line));
    if (start < 0) return null;
    // A long station name can wrap onto the next line before the provider field.
    const end = [start + 1, start + 2].find(index => provider.test(lines[index] ?? ''));
    if (!end) return null;
    const location = lines.slice(start, end).join(' ').replace(label, '')
        .replace(/^\d+\s*[-–]\s*/, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
    return /\p{L}/u.test(location) && location.length <= 150 && !/\bdefault location\b/i.test(location)
        ? location : null;
}

function tripNotes(lines: string[]) {
    const entry = tripLocation(lines, 'entry');
    const exit = tripLocation(lines, 'exit');
    if (entry && exit) return entry.toLowerCase() === exit.toLowerCase() ? null : `${entry} → ${exit}`;
    if (entry) return `From ${entry}`;
    return exit ? `To ${exit}` : null;
}

function parseParties(lines: string[], payees: FinanceOcrPayee[], sharedReceipt = false) {
    const merchantLines = lines.map(cleanMerchant);
    let explicitMerchant = labeledPartyValue(merchantLines, /^(?:pay\s+to|merchant\s+name)\b/i, 'merchant')
        ?? labeledPartyValue(merchantLines, plainMerchantLabel, 'merchant');
    let explicitPayee = labeledPartyValue(
        lines,
        /^(?:payee|recipient|transfer\s+(?:recipient|to)|to)\b(?!\s+(?:reference|ref))(?:\s+name)?/i,
        'payee',
    );
    if (sharedReceipt && explicitMerchant && isRytPartyNoise(explicitMerchant)) explicitMerchant = null;
    if (sharedReceipt && explicitPayee && isRytPartyNoise(explicitPayee)) explicitPayee = null;
    const savedExplicitPayee = matchSavedPayee(explicitPayee, payees);

    if (explicitMerchant || explicitPayee) {
        return {
            merchant: explicitMerchant,
            payeeId: savedExplicitPayee?.id || null,
            payeeName: savedExplicitPayee?.name || explicitPayee,
        };
    }

    if (sharedReceipt) return { merchant: null, payeeId: null, payeeName: null };
    for (const line of lines) {
        const value = cleanParty(line);
        if (!validParty(value)) continue;
        const savedPayee = matchSavedPayee(value, payees);
        if (savedPayee) {
            return { merchant: null, payeeId: savedPayee.id, payeeName: savedPayee.name };
        }
    }

    const candidate = fallbackParty(lines);
    // Older corrections are keyed by the original heading. Keep it only as learning evidence.
    const heading = candidate && detailsHeading.test(candidate) ? candidate : null;
    return { merchant: candidate && !heading ? cleanMerchant(candidate) : null, payeeId: null, payeeName: null, heading };
}

export function parseFinanceText(
    normalizedText: string,
    rules: FinanceOcrRule[],
    sources: FinanceOcrSource[],
    filename: string | null = null,
    payees: FinanceOcrPayee[] = [],
    sourceTemplates: FinanceOcrSourceTemplate[] = [],
    fieldTemplates: FinanceOcrFieldTemplate[] = [],
    receiptProcessing?: FinanceReceiptProcessing,
): ParsedCandidate {
    const sharedReceipt = receiptProcessing?.format === 'ryt_shared_v1';
    if (sharedReceipt) normalizedText = rytTransactionText(normalizedText);
    const lines = normalizedText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const normalized = lines.join('\n').toLowerCase();
    const activeSources = sources.filter((source) => !source.is_archived);
    const sourceDetection = detectFinanceSource(
        normalizedText,
        filename,
        activeSources,
        sourceTemplates,
    );
    const sourceDetectionSignals = [...sourceDetection.signals];
    const sourceSignalsConflict = sourceDetection.hasConflict;
    const parties = parseParties(lines, payees, sharedReceipt);
    const recipientReference = extractFinanceRecipientReference(normalizedText);
    const payload: FinanceCandidatePayload = {
        amount: parseAmount(lines),
        currency: FINANCE_V1_CURRENCY,
        merchant: parties.merchant,
        payee_id: parties.payeeId,
        payee_name: parties.payeeName,
        direction: parseDirection(normalizedText),
        transaction_date: parseTransactionDate(normalizedText)
            ?? (hasReceiptToday(normalizedText) ? screenshotFilenameDate(filename) : null),
        source_id: sourceDetection.sourceId,
        category_id: null,
        reference_number: extractFinanceReferenceNumber(normalizedText),
        notes: mergeFinanceRecipientReferenceIntoNotes(recipientReference, null),
        matched_rule_names: [],
        learned_field_rule_ids: [],
        duplicate_transaction_id: null,
    };

    let firstMatchedRuleId: string | null = null;
    let categoryMatchedRuleId: string | null = null;
    const parsedMerchant = payload.merchant;
    const inferredSourceId = payload.source_id;
    const inferredDirection = payload.direction;
    let ruleAssignedSource = false;
    let categoryAssigned = false;
    let directionAssigned = false;
    let merchantAssigned = false;
    const screenshotOverrides: FinanceParserTemplateField[] = [];
    for (const rule of rules.filter(rule => rule.is_active && (rule.source === 'manual' || rule.source === 'screenshot')).sort(compareFinanceParserRules)) {
        const screenshotRule = rule.source === 'screenshot';
        const activeTarget = screenshotRule && rule.source_id ? activeSources.find(source => source.id === rule.source_id) : undefined;
        if (screenshotRule && rule.source_id && !activeTarget) continue;
        if (!financeRuleMatches(rule, normalized, parsedMerchant)) continue;
        if (rule.auto_created_at && rule.source_id && rule.source_id !== inferredSourceId) continue;
        if (rule.auto_created_at && inferredDirection && rule.direction && rule.direction !== inferredDirection) continue;
        firstMatchedRuleId ??= rule.id;
        payload.matched_rule_names.push(rule.name);
        if (rule.category_id && !categoryAssigned) {
            payload.category_id = rule.category_id;
            payload.category_assignment = { origin: 'manual', rule_id: rule.id };
            categoryAssigned = true;
            categoryMatchedRuleId = rule.id;
        }
        if (rule.source_id && !ruleAssignedSource && (screenshotRule || !payload.source_id)) {
            const signaledSourceIds = new Set(sourceDetectionSignals
                .filter((signal) => signal.kind !== 'learned_source_shadow')
                .map((signal) => signal.source_id));
            const canAssignRuleSource = screenshotRule || (!sourceSignalsConflict && (
                signaledSourceIds.size === 0 || signaledSourceIds.has(rule.source_id)
            ));
            if (canAssignRuleSource) {
                payload.source_id = rule.source_id;
                ruleAssignedSource = true;
                const source = activeTarget ?? sources.find((item) => item.id === rule.source_id);
                if (source && sourceDetectionSignals.length < 50) {
                    sourceDetectionSignals.push({
                        source_id: source.id,
                        source_name: source.name,
                        kind: 'rule_match',
                        alias: rule.pattern,
                        score: 5,
                    });
                }
            }
        }
        if (rule.direction && !directionAssigned) {
            payload.direction = rule.direction;
            directionAssigned = true;
            if (screenshotRule) screenshotOverrides.push('direction');
        }
        const merchant = screenshotRule ? rule.merchant_name : rule.match_type === 'merchant_alias' ? rule.name : null;
        if (merchant && !merchantAssigned) {
            payload.merchant = merchant;
            merchantAssigned = true;
            if (screenshotRule) {
                payload.payee_id = null;
                payload.payee_name = null;
                payload.notes = mergeFinanceRecipientReferenceIntoNotes(recipientReference, tripNotes(lines));
                screenshotOverrides.push('merchant', 'payee_name');
            }
        }
    }

    payload.parser_template_baseline = {
        reference_number: payload.reference_number, merchant: payload.merchant ?? parties.heading ?? null,
        transaction_date: payload.transaction_date, direction: payload.direction,
        payee_name: payload.payee_name, notes: payload.notes, recipient_reference: recipientReference,
    };
    const fieldTemplateResult = applyFinanceCriticalFieldTemplates(
        normalizedText,
        payload,
        payload.source_id,
        fieldTemplates,
        payees,
        filename,
        merchantAssigned ? ['merchant'] : [],
        receiptProcessing?.format,
        screenshotOverrides,
    );
    Object.assign(payload, fieldTemplateResult.payload);
    if (fieldTemplateResult.evaluations.length > 0) {
        payload.parser_template_evaluations = fieldTemplateResult.evaluations;
        payload.matched_parser_template_ids = fieldTemplateResult.evaluations
            .filter((evaluation) => evaluation.outcome === 'applied')
            .map((evaluation) => evaluation.template_id);
    }

    if (receiptProcessing) {
        payload.receipt_processing = receiptProcessing;
        for (const field of receiptProcessing.conflicts) payload[field] = null;
        if (receiptProcessing.conflicts.includes('payee_name')) { payload.payee_id = null; payload.merchant = null; }
        for (const evaluation of payload.parser_template_evaluations ?? []) {
            if (receiptProcessing.conflicts.some((field) => field === evaluation.field_name
                || field === 'notes' && evaluation.field_name === 'recipient_reference')) evaluation.outcome = 'conflict';
        }
        payload.matched_parser_template_ids = payload.parser_template_evaluations?.filter((item) => item.outcome === 'applied').map((item) => item.template_id) ?? [];
    }
    let confidence = 0;
    if (payload.amount) confidence += 0.35;
    if (payload.transaction_date) confidence += 0.2;
    if (payload.merchant || payload.payee_name) confidence += 0.15;
    if (payload.direction) confidence += 0.1;
    if (payload.source_id) confidence += 0.1;
    if (payload.category_id) confidence += 0.05;
    const matchedRuleId = categoryMatchedRuleId ?? firstMatchedRuleId;
    if (matchedRuleId) confidence += 0.05;

    return {
        confidence: Math.min(Number(confidence.toFixed(2)), 1),
        matchedRuleId,
        payload,
        sourceDetectionSignals,
    };
}
