import { describe, expect, it } from 'vitest';
import { notificationDefinitionFromText, notificationFormatText } from '@/lib/finance/notifications/editor';
import { extractNotificationPattern, validNotificationDefinition } from '@/lib/finance/notifications/patterns';
import { parseFinanceNotification } from '@/lib/finance/notifications/parser';
import type { FinanceNotificationEventInput, FinanceNotificationPattern } from '@/lib/types';

const format = '[payee name] has settled their balance of [amount] with you in [quoted group name] Group on [transaction date], [time]';
const definition = notificationDefinitionFromText(format, 'income', 'whole', false);
const pattern: FinanceNotificationPattern = {id:'pattern', user_id:'owner', source_id:'source', source_package:'my.rytbank.app',
    format_key:'ryt-group-settlement', origin:'override', name:'Ryt group settlement', definition, revision:1, is_active:true, evidence_valid:true};
const message = (group: string) => `Alex Tan has settled their balance of RM19.30 with you in ${group} Group on 08/12/2026, 9:45 AM`;

describe('Ryt group settlement format', () => {
    it.each(['“Team 2026”', '"旅行 Friends"'])('captures the settlement without retaining the group %s', group => {
        expect(notificationFormatText(definition)).toBe(format);
        expect(extractNotificationPattern(definition,message(group))).toEqual({
            payee_name:'Alex Tan', merchant:null, direction:'income', amount:19.3, transaction_date:'2026-12-08',
        });
    });
    it.each(['Group', '""', '“ ”', '“Wrong"', '“' + 'x'.repeat(121) + '”'])('requires a bounded quoted name: %s', group => {
        expect(extractNotificationPattern(definition,message(group))).toBeNull();
    });
    it('requires the settlement wording, date and time', () => {
        for(const text of [message('"A"').replace('has settled','owes'), message('"A"').split(' Group on')[0], message('"A"')+' extra']) {
            expect(extractNotificationPattern(definition,text)).toBeNull();
        }
    });
    it('keeps the group separate from saved fields and requires a whole notification', () => {
        for(const change of [{match:'contains'}, {trailing_sentence:true}, {parts:['group ',{kind:'quoted_group',field:'merchant'}]}]) {
            expect(validNotificationDefinition({...definition,...change})).toBe(false);
        }
    });
    it('keeps the rule scoped to its owner, source and app', () => {
        const event: FinanceNotificationEventInput = {source_id:'source',source_package:'my.rytbank.app',client_event_id:'event',notification_key_hash:'hash',
            captured_at:'2026-12-08T01:45:00Z',notification:{title:'Settlement',text:message('"New group"'),posted_at:'2026-12-08T01:45:00Z',subtext:null}};
        expect(parseFinanceNotification(event,[pattern],'owner').payload?.amount).toBe(19.3);
        expect(parseFinanceNotification(event,[pattern],'other').payload?.amount).toBeNull();
        expect(parseFinanceNotification({...event,source_id:'other'},[pattern],'owner').payload?.amount).toBeNull();
        expect(parseFinanceNotification({...event,source_package:'my.com.tngdigital.ewallet'},[pattern],'owner').status).toBe('ignored');
    });
});
