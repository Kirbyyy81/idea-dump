'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DatePicker } from '@/components/atoms/DatePicker';
import { Toggle } from '@/components/atoms/Toggle';
import { FINANCE_TIME_ZONE, getFinanceDateInTimeZone } from '@/lib/finance/core/values';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/atoms/Input';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { useFinanceReferenceData } from '@/app/finance/_components/FinanceReferenceData';
import {
    FinanceSettingsColumns,
    FinanceSettingsFormCard,
    FinanceSettingsLibrary,
    FinanceSettingsPanelLayout,
} from '@/app/finance/settings/_components/FinanceSettingsPanelLayout';
import { FinanceSourceDetail } from '@/lib/types';
import { useAlert } from '@/lib/contexts/AlertContext';
import { financeApiRequest } from '@/lib/finance/core/client';

function BalanceTrackingFields({ startDate, onChange, disabled }: {
    startDate: string | null;
    onChange: (value: string | null) => void;
    disabled: boolean;
}) {
    const today = getFinanceDateInTimeZone(FINANCE_TIME_ZONE);
    return <>
        <Toggle toggleLabel="Track balance" checked={startDate !== null} disabled={disabled}
            onChange={(enabled) => onChange(enabled ? today : null)} />
        {startDate !== null && <DatePicker label="Tracking start date" ariaLabel="Tracking start date"
            required value={startDate} today={today} onChange={onChange} disabled={disabled} />}
    </>;
}

export function SourcesSettingsPanel() {
    const router = useRouter();
    const { showError, showSuccess } = useAlert();
    const { upsertSource, removeSource } = useFinanceReferenceData();
    const [sources, setSources] = useState<FinanceSourceDetail[]>([]);
    const [name, setName] = useState('');
    const [filenameAliases, setFilenameAliases] = useState('');
    const [ocrAliases, setOcrAliases] = useState('');
    const [startDate, setStartDate] = useState<string | null>(null);
    const [editingStartDate, setEditingStartDate] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingName, setEditingName] = useState('');
    const [editingFilenameAliases, setEditingFilenameAliases] = useState('');
    const [editingOcrAliases, setEditingOcrAliases] = useState('');
    const [deleting, setDeleting] = useState<FinanceSourceDetail | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [pendingSourceId, setPendingSourceId] = useState<string | null>(null);

    const loadSources = useCallback(async (signal?: AbortSignal) => {
        setIsLoading(true);
        try {
            const payload = await financeApiRequest<{ data: FinanceSourceDetail[] }>(
                '/api/finance/sources',
                { signal },
                { fallbackMessage: 'Could not load sources' }
            );
            setSources(payload.data || []);
        } catch (error) {
            if (signal?.aborted) return;
            showError(error instanceof Error ? error.message : 'Could not load sources');
        } finally {
            if (!signal?.aborted) setIsLoading(false);
        }
    }, [showError]);

    useEffect(() => {
        const controller = new AbortController();
        void loadSources(controller.signal);
        return () => controller.abort();
    }, [loadSources]);

    const sortedSources = useMemo(
        () => [...sources].sort((a, b) => Number(a.is_archived) - Number(b.is_archived) || a.name.localeCompare(b.name)),
        [sources]
    );

    const createSource = async (event: FormEvent) => {
        event.preventDefault();
        setIsSaving(true);
        try {
            const payload = await financeApiRequest<{ data: FinanceSourceDetail }>('/api/finance/sources', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name,
                    balance_tracking_start_date: startDate,
                    ...(filenameAliases.trim() ? { filename_aliases: filenameAliases.split(',') } : {}),
                    ...(ocrAliases.trim() ? { ocr_aliases: ocrAliases.split(',') } : {}),
                }),
            }, { fallbackMessage: 'Could not create source' });
            setSources((current) => [...current, payload.data]);
            upsertSource(payload.data);
            if (payload.data.balance_tracking_start_date) router.refresh();
            setName('');
            setStartDate(null);
            setFilenameAliases('');
            setOcrAliases('');
            showSuccess('Source created');
        } catch (error) {
            showError(error instanceof Error ? error.message : 'Could not create source');
        } finally {
            setIsSaving(false);
        }
    };

    const updateSource = async (
        source: FinanceSourceDetail,
        updates: Partial<Pick<FinanceSourceDetail, 'name' | 'filename_aliases' | 'ocr_aliases' | 'balance_tracking_start_date' | 'is_archived'>>
    ) => {
        if (pendingSourceId) return;
        setPendingSourceId(source.id);
        try {
            const payload = await financeApiRequest<{ data: FinanceSourceDetail }>('/api/finance/sources', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: source.id, ...updates }),
            }, { fallbackMessage: 'Could not update source' });
            setSources((current) => current.map((item) => item.id === source.id ? payload.data : item));
            if (payload.data.is_archived) removeSource(payload.data.id);
            else upsertSource(payload.data);
            if (source.balance_tracking_start_date || payload.data.balance_tracking_start_date) router.refresh();
            setEditingId(null);
            showSuccess(updates.is_archived === true
                ? 'Source archived'
                : updates.is_archived === false
                    ? 'Source restored'
                    : 'Source updated');
        } catch (error) {
            showError(error instanceof Error ? error.message : 'Could not update source');
        } finally {
            setPendingSourceId(null);
        }
    };

    const deleteSource = async () => {
        if (!deleting) return;
        setIsDeleting(true);
        try {
            await financeApiRequest<{ success: true }>(`/api/finance/sources?id=${encodeURIComponent(deleting.id)}&confirm=true`, {
                method: 'DELETE',
            }, { fallbackMessage: 'Could not delete source' });
            setSources((current) => current.filter((source) => source.id !== deleting.id));
            removeSource(deleting.id);
            if (deleting.balance_tracking_start_date) router.refresh();
            setDeleting(null);
            showSuccess('Unused source permanently deleted');
        } catch (error) {
            showError(error instanceof Error ? error.message : 'Could not delete source');
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <>
            <FinanceSettingsPanelLayout>
                <FinanceSettingsColumns>
                    <form onSubmit={createSource}>
                        <FinanceSettingsFormCard
                            title="New source"
                            action={<Button type="submit" className="w-full" isLoading={isSaving}>Add source</Button>}
                        >
                            <label className="block space-y-2">
                                <span className="text-sm text-text-secondary">Name</span>
                                <Input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Maybank debit card" />
                            </label>
                            <label className="block space-y-2">
                                <span className="text-sm text-text-secondary">Filename aliases</span>
                                <Input value={filenameAliases} onChange={(event) => setFilenameAliases(event.target.value)} placeholder="Ryt Bank, Ryt_Bank" />
                            </label>
                            <label className="block space-y-2">
                                <span className="text-sm text-text-secondary">OCR aliases</span>
                                <Input value={ocrAliases} onChange={(event) => setOcrAliases(event.target.value)} placeholder="Ryt Bank" />
                            </label>
                            <p className="text-xs text-text-muted">Separate aliases with commas. The source name is always checked too.</p>
                            <BalanceTrackingFields startDate={startDate} onChange={setStartDate} disabled={isSaving} />
                        </FinanceSettingsFormCard>
                    </form>
                    <FinanceSettingsLibrary
                        title="Source library"
                        headingId="finance-source-library-heading"
                        isLoading={isLoading}
                        loadingLabel="Loading sources..."
                        isEmpty={!sortedSources.length}
                        emptyMessage="No sources yet."
                    >
                        {sortedSources.map((source) => (
                        <div key={source.id} className="px-5 py-4">
                            {editingId === source.id ? (
                                <form
                                    className="flex flex-col gap-3"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        void updateSource(source, {
                                            name: editingName,
                                            ...(editingStartDate !== source.balance_tracking_start_date
                                                ? { balance_tracking_start_date: editingStartDate } : {}),
                                            filename_aliases: editingFilenameAliases.split(',').map((alias) => alias.trim()).filter(Boolean),
                                            ocr_aliases: editingOcrAliases.split(',').map((alias) => alias.trim()).filter(Boolean),
                                        });
                                    }}
                                >
                                    <Input required aria-label={`Source name for ${source.name}`} value={editingName} onChange={(event) => setEditingName(event.target.value)} />
                                    <Input aria-label="Filename aliases" value={editingFilenameAliases} onChange={(event) => setEditingFilenameAliases(event.target.value)} placeholder="Filename aliases, comma separated" />
                                    <Input aria-label="OCR aliases" value={editingOcrAliases} onChange={(event) => setEditingOcrAliases(event.target.value)} placeholder="OCR aliases, comma separated" />
                                    {!source.is_archived && <BalanceTrackingFields startDate={editingStartDate}
                                        onChange={setEditingStartDate} disabled={pendingSourceId !== null} />}
                                    <div className="flex gap-2">
                                        <Button type="submit" isLoading={pendingSourceId === source.id} disabled={pendingSourceId !== null}>Save</Button>
                                        <Button type="button" variant="ghost" disabled={pendingSourceId !== null} onClick={() => setEditingId(null)}>Cancel</Button>
                                    </div>
                                </form>
                            ) : (
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="min-w-0">
                                        <p className="truncate font-semibold">{source.name}</p>
                                        {source.is_archived ? <p className="text-sm text-text-muted">Archived - retained for history</p> : null}
                                    </div>
                                    <div className="flex flex-wrap items-center justify-end gap-1">
                                        <Button type="button" variant="ghost" aria-label={`Edit source ${source.name}`} disabled={pendingSourceId !== null} onClick={() => {
                                            setEditingId(source.id);
                                            setEditingName(source.name);
                                            setEditingStartDate(source.balance_tracking_start_date ?? null);
                                            setEditingFilenameAliases(source.filename_aliases.join(', '));
                                            setEditingOcrAliases(source.ocr_aliases.join(', '));
                                        }}>Edit</Button>
                                        <Button type="button" variant="ghost" aria-label={`${source.is_archived ? 'Restore' : 'Archive'} source ${source.name}`} isLoading={pendingSourceId === source.id} disabled={pendingSourceId !== null} onClick={() => void updateSource(source, { is_archived: !source.is_archived })}>{source.is_archived ? 'Restore' : 'Archive'}</Button>
                                        <Button type="button" variant="ghost" aria-label={`Delete source ${source.name}`} disabled={pendingSourceId !== null} className="text-error hover:text-error" onClick={() => setDeleting(source)}>Delete</Button>
                                    </div>
                                </div>
                            )}
                        </div>
                        ))}
                    </FinanceSettingsLibrary>
                </FinanceSettingsColumns>
            </FinanceSettingsPanelLayout>
            <ConfirmDialog
                isOpen={Boolean(deleting)}
                title="Permanently delete this source?"
                description="Deletion succeeds only when no transaction, rule, review item, or learning record references this source. This cannot be undone."
                confirmLabel="Delete unused source"
                isConfirming={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={() => void deleteSource()}
            />
        </>
    );
}
