'use client';

import { useEffect, useState } from 'react';
import { Select } from '@/components/atoms/Select';
import { useFinanceReferenceData } from '@/app/finance/_components/FinanceReferenceData';
import { getFinanceReferenceCategoryOptions } from '@/lib/finance/catalog';
import { persistVirtualDefaultCategory } from '@/lib/finance/catalogClient';
import { financeApiRequest } from '@/lib/finance/core/client';
import type { FinancePayeeMapping, FinanceTransactionDirection } from '@/lib/types';

const endpoint = '/api/finance/payee-categories';

export function PayeeMappingsPanel() {
    const { categories, status, upsertCategory } = useFinanceReferenceData();
    const [payees, setPayees] = useState<FinancePayeeMapping[]>([]);
    const [selectedId, setSelectedId] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [saved, setSaved] = useState(false);
    const selected = payees.find(payee => payee.id === selectedId);

    useEffect(() => {
        const controller = new AbortController();
        financeApiRequest<{ data: FinancePayeeMapping[] }>(endpoint, { signal: controller.signal })
            .then(({ data }) => setPayees(data))
            .catch(() => { if (!controller.signal.aborted) setError('Could not load payee mappings. Reopen this section to retry.'); })
            .finally(() => setLoading(false));
        return () => controller.abort();
    }, []);

    async function save(direction: FinanceTransactionDirection, value: string) {
        if (!selected || saving) return;
        setSaving(true);
        setError('');
        setSaved(false);
        try {
            const category = await persistVirtualDefaultCategory(value);
            if (category) upsertCategory(category);
            const { data } = await financeApiRequest<{ data: FinancePayeeMapping[] }>(endpoint, {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ payee_id: selected.id, direction, category_id: category?.id ?? (value || null) }),
            });
            setPayees(data);
            setSaved(true);
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Could not save payee mapping');
        } finally { setSaving(false); }
    }

    return <div className="space-y-4 p-4 sm:p-5">
        {loading && <p role="status" className="text-sm text-text-muted">Loading payees...</p>}
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
        {!loading && !error && !payees.length && <p className="text-sm text-text-muted">Save a payee on a transaction to map a category here.</p>}
        {payees.length > 0 && <Select label="Saved payee" placeholder="Choose a payee" value={selectedId}
            disabled={saving} onChange={id => { setSelectedId(id); setSaved(false); setError(''); }}
            options={payees.map(p => ({ value: p.id, label: p.name }))} />}
        {selected && <div className="grid gap-4 sm:grid-cols-2">
            {(['expense', 'income'] as const).map(direction => {
                const value = selected[direction] ?? '';
                const options = getFinanceReferenceCategoryOptions(categories);
                if (value && !options.some(option => option.value === value)) {
                    options.push({ value, label: 'Category unavailable', disabled: true, isVirtualDefault: false });
                }
                return <Select key={direction} label={direction === 'expense' ? 'Expense category' : 'Income category'}
                    disabled={saving || status !== 'ready'} value={value} onChange={id => void save(direction, id)}
                    options={[{ value: '', label: 'No mapping' }, ...options]} />;
            })}
        </div>}
        {selected && <p className="text-sm text-text-muted">Without a mapping, expense notifications default to Food. Editing a transaction never changes these mappings.</p>}
        <p role="status" className="text-sm text-text-muted empty:hidden">{saving ? 'Saving...' : saved ? 'Mapping saved.' : ''}</p>
    </div>;
}
