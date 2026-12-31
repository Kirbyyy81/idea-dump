'use client';
import { useRef, useState, type FormEvent } from 'react';
import { submitFinanceFormOnEnter } from '@/app/finance/_components/submitFinanceFormOnEnter';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/atoms/Input';
import { Textarea } from '@/components/atoms/Textarea';
import { Select } from '@/components/atoms/Select';
import { Toggle } from '@/components/atoms/Toggle';
import { FormDialog } from '@/components/molecules/FormDialog';
import { financeApiRequest } from '@/lib/finance/core/client';
import { notificationEditorFields, notificationFormatText, notificationDefinitionFromText } from '@/lib/finance/notifications/editor';
import type { FinanceNotificationPattern } from '@/lib/types';
import { MAX_FINANCE_MERCHANT_LENGTH } from '@/lib/finance/core/values';
import { useFinanceReferenceData } from '@/app/finance/_components/FinanceReferenceData';

export function NotificationPatternForm({ sourceId, pattern, packages, onClose, onSaved }: {
    sourceId: string; packages: string[]; pattern?: Pick<FinanceNotificationPattern,'id'|'name'|'revision'|'definition'|'is_active'|'source_package'>;
    onClose: () => void; onSaved: () => Promise<void>;
}) {
    const {categories}=useFinanceReferenceData();
    const [name,setName]=useState(pattern?.name ?? ''), [format,setFormat]=useState(pattern ? notificationFormatText(pattern.definition) : '');
    const [sourcePackage,setSourcePackage]=useState(pattern?.source_package ?? '*');
    const [merchant,setMerchant]=useState(pattern?.definition.fixed_merchant ?? '');
    const [category,setCategory]=useState(pattern?.definition.category_id ?? '');
    const [direction,setDirection]=useState<string>(pattern?.definition.direction ?? '');
    const [match,setMatch]=useState(pattern?.definition.match ?? 'whole');
    const [trailing,setTrailing]=useState(pattern?.definition.trailing_sentence ?? false);
    const [active,setActive]=useState(pattern?.is_active ?? true), [saving,setSaving]=useState(false), [error,setError]=useState('');
    const field=useRef<HTMLTextAreaElement>(null);
    function insert(token: string) {
        const start=field.current?.selectionStart ?? format.length, end=field.current?.selectionEnd ?? format.length;
        const text=`[${token}]`;setFormat(format.slice(0,start)+text+format.slice(end));
        requestAnimationFrame(()=>{field.current?.focus();field.current?.setSelectionRange(start+text.length,start+text.length);});
    }
    async function save(event: FormEvent) {
        event.preventDefault();setError('');setSaving(true);
        try {
            const definition=notificationDefinitionFromText(format,direction,match,trailing,merchant,category);
            await financeApiRequest('/api/finance/notification-patterns',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({
                kind:'extract',source_id:sourceId,name,definition,is_active:active,
                ...(pattern ? {id:pattern.id,revision:pattern.revision} : {id:null,revision:null,source_package:sourcePackage}),
            })});
            await onSaved();
        } catch(e){setError(e instanceof Error ? e.message : 'Could not save pattern');}
        finally{setSaving(false);}
    }
    return <FormDialog title={pattern ? 'Edit notification pattern' : 'Add notification pattern'} onClose={onClose} busy={saving}>
        <form onSubmit={save} onKeyDown={submitFinanceFormOnEnter} className="space-y-4">
            <Input label="Rule name" value={name} onChange={event=>setName(event.target.value)} required maxLength={100} disabled={saving}/>
            <Select label="Notification app" value={sourcePackage} onChange={setSourcePackage} disabled={saving || Boolean(pattern)}
                options={packages.map(value=>({value,label:value==='*'?'Any app linked to this source':value}))}/>
            <Textarea ref={field} label="Matching format" value={format} onChange={event=>setFormat(event.target.value)} required maxLength={3000} disabled={saving}
                description="Use fields for changing values. Put [notes] last to capture the trailing description."/>
            <Select label="Insert field" value="" options={[{value:'',label:'Choose a field'},...notificationEditorFields.map(value=>({value,label:value}))]} onChange={insert} disabled={saving}/>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select label="Direction" value={direction} onChange={setDirection} disabled={saving} options={[{value:'',label:'Not specified'},{value:'expense',label:'Expense'},{value:'income',label:'Income'}]}/>
                <Select label="Match" value={match} onChange={setMatch} disabled={saving} options={[{value:'whole',label:'Whole notification body'},{value:'contains',label:'Contains this format'}]}/>
            </div>
            <Toggle toggleLabel="Allow trailing text" checked={trailing} onChange={setTrailing} disabled={saving}/>
            <Input label="Fixed merchant" value={merchant} onChange={event=>setMerchant(event.target.value)}
                maxLength={MAX_FINANCE_MERCHANT_LENGTH} disabled={saving}
                description="Optional for whole messages with [amount] and no merchant or payee field."/>
            {merchant.trim() && <Select label="Category" value={category} onChange={setCategory} disabled={saving}
                options={[{value:'',label:'Automatic'},...categories.map(({id,name})=>({value:id,label:name})),
                    ...(category && !categories.some(c=>c.id===category) ? [{value:category,label:'Unavailable category'}] : [])]}/>}
            <Toggle toggleLabel="Enabled" checked={active} onChange={setActive} disabled={saving}/>
            {error && <p role="alert" className="text-sm text-error">{error}</p>}
            <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button><Button type="submit" isLoading={saving}>Save pattern</Button></div>
        </form>
    </FormDialog>;
}
