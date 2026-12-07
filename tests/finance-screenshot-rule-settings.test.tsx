import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { RulesSettingsPanel } from '@/app/finance/settings/_components/RulesSettingsPanel';
import type { FinanceRuleView } from '@/lib/types';

const mocks = vi.hoisted(() => ({
    request: vi.fn(), persistCategory: vi.fn(), upsertCategory: vi.fn(),
    showError: vi.fn(), showSuccess: vi.fn(),
}));

vi.mock('@/lib/contexts/AlertContext', () => ({
    useAlert: () => ({ showError: mocks.showError, showSuccess: mocks.showSuccess }),
}));
vi.mock('@/app/finance/_components/FinanceReferenceData', () => ({
    useFinanceReferenceData: () => ({
        status: 'ready',
        sources: [{ id: 'card', name: 'TnG Card' }],
        categories: [],
        upsertCategory: mocks.upsertCategory,
    }),
}));
vi.mock('@/lib/finance/core/client', () => ({ financeApiRequest: mocks.request }));
vi.mock('@/lib/finance/catalogClient', () => ({ persistVirtualDefaultCategory: mocks.persistCategory }));

const rail: FinanceRuleView = {
    id: 'rail', name: 'Rail fares', match_type: 'screenshot_text', source: 'screenshot',
    pattern: 'Transaction Type Usage', screenshot_markers: ['40_KVMRT'], merchant_name: 'Rapid KL',
    category_id: 'transport', source_id: 'card', direction: 'expense', priority: 100, is_active: true,
    auto_created_at: null, learning_evidence_count: null, created_at: '2026-12-03',
    category: { name: 'Transport' },
};

function stubRequests(rules: Partial<FinanceRuleView>[] = []) {
    mocks.request.mockImplementation(async (url: string, request?: RequestInit) => {
        if (url !== '/api/finance/rules') return { data: [] };
        if (!request?.method) return { data: rules, learning: { availability: 'never_run' } };
        return { data: { ...rail, ...JSON.parse(String(request.body)) } };
    });
}

async function choose(label: string, option: string) {
    fireEvent.click(screen.getByRole('combobox', { name: label }));
    fireEvent.click(await screen.findByRole('option', { name: option }));
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.persistCategory.mockResolvedValue(null);
});

it('adds a screenshot rule with trimmed markers and the selected source, category, and direction', async () => {
    stubRequests();
    const category = { id: 'transport', name: 'Transport' };
    mocks.persistCategory.mockResolvedValue(category);
    render(<RulesSettingsPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'New rule' }));
    fireEvent.change(screen.getByRole('textbox', { name: /^Rule name/ }), { target: { value: 'Rail fares' } });
    await choose('Match type', 'Screenshot text');
    fireEvent.change(screen.getByRole('textbox', { name: /^Required screenshot text/ }), { target: { value: 'Transaction Type Usage' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Additional markers' }), { target: { value: ' 40_KVMRT \n\n KJ LINE ' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Set merchant' }), { target: { value: 'Rapid KL' } });
    await choose('Set source', 'TnG Card');
    await choose('Set category', 'Transport');
    await choose('Set direction', 'Expense');
    fireEvent.click(screen.getByRole('switch', { name: 'Treat different references as separate transactions' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Priority' }), { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add rule' }));
    await screen.findByRole('button', { name: 'Edit Rail fares' });
    expect(mocks.upsertCategory).toHaveBeenCalledWith(category);
    expect(mocks.showSuccess).toHaveBeenCalledWith('Rule added');
    const post = mocks.request.mock.calls.find(([url, request]) => url === '/api/finance/rules' && request?.method === 'POST');
    expect(JSON.parse(post?.[1].body)).toMatchObject({
        name: 'Rail fares', match_type: 'screenshot_text', pattern: 'Transaction Type Usage', merchant_name: 'Rapid KL',
        source_id: 'card', category_id: 'transport', direction: 'expense', screenshot_markers: ['40_KVMRT', 'KJ LINE'], priority: '50',
        distinct_references: true,
    });
});

it('edits and pauses a saved screenshot rule and handles failed changes', async () => {
    stubRequests([{ ...rail, source_id: 'archived-card' }, { ...rail, id: 'toll', name: 'Toll Payment', source: 'manual' }]);
    render(<RulesSettingsPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'New rule' }));
    const edit = await screen.findByRole('button', { name: 'Edit Rail fares' });
    expect(screen.queryByRole('button', { name: 'Edit Toll Payment' })).toBeNull();
    fireEvent.click(edit);
    expect(screen.getByRole('combobox', { name: 'Set source' }).textContent).toContain('Unavailable source');
    expect(screen.getByRole('combobox', { name: 'Set category' }).textContent).toContain('Transport');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel edit' }));
    fireEvent.click(edit);
    fireEvent.change(screen.getByRole('textbox', { name: 'Set merchant' }), { target: { value: 'Rapid Rail' } });
    mocks.request.mockRejectedValueOnce(new Error('Could not update the rule'));
    fireEvent.click(screen.getByRole('button', { name: 'Save rule' }));
    await waitFor(() => expect(mocks.showError).toHaveBeenCalledWith('Could not update the rule'));
    expect((screen.getByRole('textbox', { name: 'Set merchant' }) as HTMLInputElement).value).toBe('Rapid Rail');
    fireEvent.click(screen.getByRole('button', { name: 'Save rule' }));
    await waitFor(() => expect(mocks.showSuccess).toHaveBeenCalledWith('Rule saved'));

    const status = screen.getByRole('switch', { name: 'Enable Rail fares' });
    mocks.request.mockRejectedValueOnce(new Error('Could not pause the rule'));
    fireEvent.click(status);
    await waitFor(() => expect(mocks.showError).toHaveBeenCalledWith('Could not pause the rule'));
    expect(status.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(status);
    await waitFor(() => expect(status.getAttribute('aria-checked')).toBe('false'));
});
