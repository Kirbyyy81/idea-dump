'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/atoms/Input';
import { Select } from '@/components/atoms/Select';
import { Textarea } from '@/components/atoms/Textarea';
import { Toggle } from '@/components/atoms/Toggle';
import {
    FinanceRule,
    FinanceLearningSummary,
    FinanceShadowRulesSummary,
    FinanceRuleView,
    FinanceTransactionDirection,
} from '@/lib/types';
import { useAlert } from '@/lib/contexts/AlertContext';
import {
    getFinanceReferenceCategoryOptions,
} from '@/lib/finance/catalog';
import { persistVirtualDefaultCategory } from '@/lib/finance/catalogClient';
import { financeApiRequest } from '@/lib/finance/core/client';
import { sortFinanceRules } from '@/lib/finance/rules';
import { FinanceReferenceDataState, useFinanceReferenceData } from '@/app/finance/_components/FinanceReferenceData';
import { CategoryMemoriesPanel } from './CategoryMemoriesPanel';
import { FinanceSettingsPanelLayout } from './FinanceSettingsPanelLayout';
import { LearningSummaryPanel } from './LearningSummaryPanel';
import { NotificationPatternsPanel } from './NotificationPatternsPanel';
import { PayeeMappingsPanel } from './PayeeMappingsPanel';
import { RulesSettingsSection } from './RulesSettingsSection';

type MatchType = FinanceRule['match_type'];
type RuleWithRelations = FinanceRuleView;
type RulesSection = 'new-rule' | 'notification-patterns' | 'learned-categories' | 'payee-mappings' | 'learning';

const initialForm = {
    name: '',
    match_type: 'merchant_alias' as MatchType,
    pattern: '',
    screenshotMarkers: '',
    merchantName: '',
    distinctReferences: false,
    source_id: '',
    category_id: '',
    direction: '' as FinanceTransactionDirection | '',
    priority: '100',
};

const matchTypeOptions = [
    { value: 'merchant_alias', label: 'Merchant alias' },
    { value: 'keyword', label: 'Keyword' },
    { value: 'exact_phrase', label: 'Exact phrase' },
    { value: 'account_hint', label: 'Source hint' },
    { value: 'screenshot_text', label: 'Screenshot text' },
];

export function RulesSettingsPanel() {
    const { showError, showSuccess } = useAlert();
    const {
        sources,
        categories,
        status: referenceStatus,
        error: referenceError,
        refresh: refreshReferenceData,
        upsertCategory,
    } = useFinanceReferenceData();
    const [learning, setLearning] = useState<FinanceLearningSummary>({ availability: 'never_run' });
    const [shadowRules, setShadowRules] = useState<FinanceShadowRulesSummary>({ availability: 'unavailable' });
    const [form, setForm] = useState(initialForm);
    const [screenshotRules, setScreenshotRules] = useState<RuleWithRelations[]>([]);
    const [editingRule, setEditingRule] = useState<RuleWithRelations | null>(null);
    const [openSection, setOpenSection] = useState<RulesSection | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const nameInput = useRef<HTMLInputElement>(null);
    const ruleListRevision = useRef(0);
    const isScreenshotRule = form.match_type === 'screenshot_text';
    const sourceOptions = sources.map(source => ({ value: source.id, label: source.name }));
    const categoryOptions = getFinanceReferenceCategoryOptions(categories);
    if (editingRule?.source_id && !sourceOptions.some(option => option.value === editingRule.source_id)) {
        sourceOptions.push({ value: editingRule.source_id, label: editingRule.finance_source?.name ?? 'Unavailable source' });
    }
    if (editingRule?.category_id && !categoryOptions.some(option => option.value === editingRule.category_id)) {
        categoryOptions.push({ value: editingRule.category_id, label: editingRule.category?.name ?? 'Unavailable category', isVirtualDefault: false });
    }

    const loadData = useCallback(async (signal?: AbortSignal) => {
        const revision = ruleListRevision.current;
        setIsLoading(true);
        try {
            const rulesPayload = await financeApiRequest<{
                data: RuleWithRelations[];
                learning: FinanceLearningSummary;
                shadow_rules?: FinanceShadowRulesSummary;
            }>('/api/finance/rules', { signal });
            if (signal?.aborted) return;
            setLearning(rulesPayload.learning || { availability: 'unavailable' });
            setShadowRules(rulesPayload.shadow_rules || { availability: 'unavailable' });
            if (ruleListRevision.current === revision) {
                setScreenshotRules(rulesPayload.data.filter(rule => rule.source === 'screenshot'));
            }
        } catch (error) {
            if (signal?.aborted) return;
            showError(error instanceof Error ? error.message : 'Could not load finance rules');
        } finally {
            if (!signal?.aborted) setIsLoading(false);
        }
    }, [showError]);
    useEffect(() => {
        const controller = new AbortController();
        void loadData(controller.signal);
        return () => controller.abort();
    }, [loadData]);

    function storeScreenshotRule(rule: RuleWithRelations) {
        ruleListRevision.current += 1;
        setScreenshotRules(current => sortFinanceRules([...current.filter(item => item.id !== rule.id), rule]));
    }

    function resetForm() {
        setForm(initialForm);
        setEditingRule(null);
    }

    function editRule(rule: RuleWithRelations) {
        setEditingRule(rule);
        setForm({
            name: rule.name, match_type: rule.match_type, pattern: rule.pattern,
            screenshotMarkers: (rule.screenshot_markers ?? []).join('\n'), merchantName: rule.merchant_name ?? '',
            distinctReferences: rule.distinct_references === true,
            source_id: rule.source_id ?? '', category_id: rule.category_id ?? '',
            direction: rule.direction ?? '', priority: String(rule.priority),
        });
        nameInput.current?.focus();
    }

    const saveRule = async (event: FormEvent) => {
        event.preventDefault();
        setIsSaving(true);
        try {
            let categoryId = form.category_id;
            const persistedCategory = await persistVirtualDefaultCategory(categoryId);
            if (persistedCategory) {
                categoryId = persistedCategory.id;
                upsertCategory(persistedCategory);
            }
            const { screenshotMarkers, merchantName, distinctReferences, ...values } = form;
            const screenshotSettings = isScreenshotRule ? {
                screenshot_markers: screenshotMarkers.split('\n').map(marker => marker.trim()).filter(Boolean),
                merchant_name: merchantName,
                distinct_references: distinctReferences,
            } : {};
            const { data } = await financeApiRequest<{ data: RuleWithRelations }>('/api/finance/rules', {
                method: editingRule ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...values, ...screenshotSettings, category_id: categoryId, id: editingRule?.id }),
            }, { fallbackMessage: 'Could not save rule' });
            if (data.source === 'screenshot') storeScreenshotRule(data);
            resetForm();
            showSuccess(editingRule ? 'Rule saved' : 'Rule added');
        } catch (error) {
            showError(error instanceof Error ? error.message : 'Could not save rule');
        } finally {
            setIsSaving(false);
        }
    };

    async function setRuleActive(rule: RuleWithRelations, isActive: boolean) {
        setIsSaving(true);
        try {
            const { data } = await financeApiRequest<{ data: RuleWithRelations }>('/api/finance/rules', {
                method: 'PUT', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: rule.id, is_active: isActive }),
            }, { fallbackMessage: 'Could not change rule status' });
            storeScreenshotRule(data);
        } catch (error) {
            showError(error instanceof Error ? error.message : 'Could not change rule status');
        } finally {
            setIsSaving(false);
        }
    }

    function toggleSection(section: RulesSection) {
        setOpenSection(current => current === section ? null : section);
    }

    return (
        <FinanceSettingsPanelLayout>
            {referenceStatus !== 'ready' ? (
                <FinanceReferenceDataState
                    status={referenceStatus}
                    error={referenceError}
                    retry={refreshReferenceData}
                />
            ) : null}

            <div className="space-y-3">
                <RulesSettingsSection title="New rule" expanded={openSection === 'new-rule'} onToggle={() => toggleSection('new-rule')}>
                    <form onSubmit={saveRule} className="space-y-4 p-4 sm:p-5">
                        {editingRule ? <h3 className="text-sm font-semibold">Edit screenshot rule</h3> : null}
                        <Input ref={nameInput} label="Rule name" required maxLength={120} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} />
                        <Select label="Match type" disabled={editingRule !== null} value={form.match_type} onChange={match_type => setForm({ ...form, match_type: match_type as MatchType })} options={matchTypeOptions} />
                        <Input label={isScreenshotRule ? 'Required screenshot text' : 'Text to match'} required maxLength={500} value={form.pattern} onChange={event => setForm({ ...form, pattern: event.target.value })} />
                        {isScreenshotRule ? (
                            <>
                                <Textarea label="Additional markers" description="Enter one marker per line. When provided, at least one marker must also appear."
                                    rows={3} value={form.screenshotMarkers} onChange={event => setForm({ ...form, screenshotMarkers: event.target.value })} />
                                <Input label="Set merchant" maxLength={500} value={form.merchantName} onChange={event => setForm({ ...form, merchantName: event.target.value })} />
                            </>
                        ) : null}
                        <Select label="Set source" description={isScreenshotRule ? 'Replaces the source detected from the screenshot.' : undefined}
                            disabled={referenceStatus !== 'ready'} value={form.source_id} onChange={source_id => setForm({ ...form, source_id })}
                            options={[{ value: '', label: 'Do not change' }, ...sourceOptions]} />
                        <Select label="Set category" disabled={referenceStatus !== 'ready'} value={form.category_id} onChange={category_id => setForm({ ...form, category_id })}
                            options={[{ value: '', label: 'Do not change' }, ...categoryOptions]} />
                        <Select label="Set direction" value={form.direction} onChange={direction => setForm({ ...form, direction: direction as FinanceTransactionDirection | '' })}
                            options={[{ value: '', label: 'Do not change' }, { value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]} />
                        {isScreenshotRule ? <Toggle toggleLabel="Treat different references as separate transactions"
                            className="h-auto min-h-10 py-2 text-left" checked={form.distinctReferences}
                            description="Requires a source and merchant. If a reference is missing, Finance still checks for similar transactions."
                            disabled={isSaving} onChange={distinctReferences => setForm({ ...form, distinctReferences })} /> : null}
                        <Input label="Priority" type="number" step="1" value={form.priority} onChange={event => setForm({ ...form, priority: event.target.value })} />
                        <div className="flex gap-2">
                            {editingRule ? <Button type="button" variant="secondary" onClick={resetForm} disabled={isSaving}>Cancel edit</Button> : null}
                            <Button type="submit" className="flex-1" isLoading={isSaving} disabled={isLoading || referenceStatus !== 'ready'}>{editingRule ? 'Save rule' : 'Add rule'}</Button>
                        </div>
                    </form>
                    {screenshotRules.length ? (
                        <section aria-labelledby="finance-screenshot-rules" className="border-t border-border-default p-4 sm:p-5">
                            <h3 id="finance-screenshot-rules" className="text-sm font-semibold">Saved screenshot rules</h3>
                            <ul className="divide-y divide-border-default">
                                {screenshotRules.map(rule => (
                                    <li key={rule.id} className="flex flex-wrap items-center justify-between gap-2 py-3 [overflow-wrap:anywhere]">
                                        <div className="min-w-0">
                                            <h4 className="text-sm font-semibold">{rule.name}</h4>
                                            <p className="text-xs text-text-secondary">{rule.pattern}</p>
                                            {rule.distinct_references && <p className="text-xs text-text-secondary">Different references are separate transactions</p>}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Button type="button" variant="ghost" aria-label={`Edit ${rule.name}`} disabled={isSaving} onClick={() => editRule(rule)}>Edit</Button>
                                            <Toggle ariaLabel={`Enable ${rule.name}`} toggleLabel={rule.is_active ? 'Enabled' : 'Disabled'} checked={rule.is_active}
                                                disabled={isSaving} onChange={active => void setRuleActive(rule, active)} />
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ) : null}
                </RulesSettingsSection>
                <RulesSettingsSection title="Notification patterns" expanded={openSection === 'notification-patterns'} onToggle={() => toggleSection('notification-patterns')}>
                    <NotificationPatternsPanel />
                </RulesSettingsSection>
                <RulesSettingsSection title="Learned categories" expanded={openSection === 'learned-categories'} onToggle={() => toggleSection('learned-categories')}>
                    <CategoryMemoriesPanel />
                </RulesSettingsSection>
                <RulesSettingsSection title="Payee mappings" expanded={openSection === 'payee-mappings'} onToggle={() => toggleSection('payee-mappings')}>
                    {openSection === 'payee-mappings' && <PayeeMappingsPanel />}
                </RulesSettingsSection>
                <RulesSettingsSection title="Learning" expanded={openSection === 'learning'} onToggle={() => toggleSection('learning')}>
                    <LearningSummaryPanel isLoading={isLoading} summary={learning} shadowRules={shadowRules} onRefresh={() => void loadData()} />
                </RulesSettingsSection>
            </div>
        </FinanceSettingsPanelLayout>
    );
}
