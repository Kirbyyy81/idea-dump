import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SourcesSettingsPanel } from '@/app/finance/settings/_components/SourcesSettingsPanel';

const mocks = vi.hoisted(() => ({
    request: vi.fn(), refresh: vi.fn(), upsertSource: vi.fn(), removeSource: vi.fn(),
    showSuccess: vi.fn(), showError: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => mocks }));
vi.mock('@/lib/contexts/AlertContext', () => ({ useAlert: () => mocks }));
vi.mock('@/app/finance/_components/FinanceReferenceData', () => ({ useFinanceReferenceData: () => mocks }));
vi.mock('@/lib/finance/core/client', () => ({ financeApiRequest: mocks.request }));

const wallet = {
    id: 'wallet', name: 'TnG', is_archived: false, filename_aliases: [], ocr_aliases: [],
    balance_tracking_start_date: null,
};
const tracked = { ...wallet, balance_tracking_start_date: '2026-09-05' };

async function editWallet() {
    fireEvent.click(await screen.findByRole('button', { name: 'Edit source TnG' }));
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' });
    return within(save.form!);
}

function lastRequestBody() {
    return JSON.parse(mocks.request.mock.calls.at(-1)![1].body);
}

describe('Source balance settings', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-09-21T17:00:00Z'));
    });

    afterEach(() => { vi.useRealTimers(); });

    it.each([null, '2026-09-22'])('creates a source starting %s and resets tracking for the next source', async (date) => {
        const created = { ...wallet, balance_tracking_start_date: date };
        mocks.request.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({ data: created });
        render(<SourcesSettingsPanel />);
        await screen.findByText('No sources yet.');
        const toggle = screen.getByRole('switch', { name: 'Track balance' });
        expect(toggle.getAttribute('aria-checked')).toBe('false');
        fireEvent.change(screen.getByLabelText('Name'), { target: { value: wallet.name } });
        if (date) fireEvent.click(toggle);
        fireEvent.click(screen.getByRole('button', { name: 'Add source' }));

        await screen.findByText(wallet.name);
        expect(lastRequestBody()).toEqual({ name: wallet.name, balance_tracking_start_date: date });
        expect(mocks.upsertSource).toHaveBeenCalledWith(created);
        expect(mocks.refresh).toHaveBeenCalledTimes(date ? 1 : 0);
        expect(toggle.getAttribute('aria-checked')).toBe('false');
    });

    it('saves a backdated start, clears it and defaults to today in Kuala Lumpur when re-enabled', async () => {
        mocks.request.mockResolvedValueOnce({ data: [wallet] })
            .mockResolvedValueOnce({ data: tracked }).mockResolvedValueOnce({ data: wallet });
        render(<SourcesSettingsPanel />);
        const editor = await editWallet();
        const date = { name: /Tracking start date/ };
        expect(editor.queryByRole('button', date)).toBeNull();
        fireEvent.click(editor.getByRole('switch'));
        fireEvent.click(editor.getByRole('button', date));
        fireEvent.click(screen.getByRole('button', { name: /Saturday, 5 September 2026/ }));
        fireEvent.click(editor.getByRole('button', { name: 'Save' }));
        expect(lastRequestBody()).toMatchObject({ id: wallet.id, balance_tracking_start_date: '2026-09-05' });

        const saved = await editWallet();
        expect(saved.getByRole('button', { name: /05 Sept 2026/ })).toBeTruthy();
        fireEvent.click(saved.getByRole('switch'));
        fireEvent.click(saved.getByRole('button', { name: 'Save' }));
        expect(lastRequestBody()).toMatchObject({ id: wallet.id, balance_tracking_start_date: null });

        const cleared = await editWallet();
        expect(mocks.refresh).toHaveBeenCalledTimes(2);
        fireEvent.click(cleared.getByRole('switch'));
        expect(cleared.getByRole('button', { name: /22 Sept 2026/ })).toBeTruthy();
    });

    it('keeps an unsaved date visible when the server rejects the change', async () => {
        const conflict = 'Source changed concurrently. Reload and retry.';
        mocks.request.mockResolvedValueOnce({ data: [tracked] }).mockRejectedValueOnce(new Error(conflict));
        render(<SourcesSettingsPanel />);
        const editor = await editWallet();
        fireEvent.click(editor.getByRole('button', { name: /Tracking start date/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Today' }));
        fireEvent.click(editor.getByRole('button', { name: 'Save' }));

        await waitFor(() => expect(mocks.showError).toHaveBeenCalledWith(conflict));
        expect(lastRequestBody().balance_tracking_start_date).toBe('2026-09-22');
        expect(editor.getByRole('button', { name: /22 Sept 2026/ })).toBeTruthy();
        expect(mocks.refresh).not.toHaveBeenCalled();
        expect(mocks.upsertSource).not.toHaveBeenCalled();
    });

    it('omits unchanged tracking settings when renaming a source', async () => {
        mocks.request.mockResolvedValueOnce({ data: [tracked] })
            .mockResolvedValueOnce({ data: { ...tracked, name: 'Wallet' } });
        render(<SourcesSettingsPanel />);
        const editor = await editWallet();
        fireEvent.change(editor.getByLabelText('Source name for TnG'), { target: { value: 'Wallet' } });
        fireEvent.click(editor.getByRole('button', { name: 'Save' }));
        await screen.findByText('Wallet');
        expect(lastRequestBody()).not.toHaveProperty('balance_tracking_start_date');
    });

    it('refreshes the dashboard on archive and restores the source with tracking off', async () => {
        mocks.request.mockResolvedValueOnce({ data: [tracked] })
            .mockResolvedValueOnce({ data: { ...wallet, is_archived: true } })
            .mockResolvedValueOnce({ data: wallet });
        render(<SourcesSettingsPanel />);
        fireEvent.click(await screen.findByRole('button', { name: 'Archive source TnG' }));
        const archived = await editWallet();
        expect(mocks.removeSource).toHaveBeenCalledWith(wallet.id);
        expect(mocks.refresh).toHaveBeenCalledOnce();
        expect(archived.queryByRole('switch')).toBeNull();
        fireEvent.click(archived.getByRole('button', { name: 'Cancel' }));
        fireEvent.click(screen.getByRole('button', { name: 'Restore source TnG' }));
        await screen.findByRole('button', { name: 'Archive source TnG' });
        expect((await editWallet()).getByRole('switch').getAttribute('aria-checked')).toBe('false');
        expect(mocks.upsertSource).toHaveBeenCalledWith(wallet);
    });

    it('removes a tracked source from the dashboard only after a successful deletion', async () => {
        mocks.request.mockResolvedValueOnce({ data: [tracked] }).mockResolvedValueOnce({ success: true });
        render(<SourcesSettingsPanel />);
        fireEvent.click(await screen.findByRole('button', { name: 'Delete source TnG' }));
        expect(mocks.refresh).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Delete unused source' }));
        await waitFor(() => expect(mocks.refresh).toHaveBeenCalledOnce());
        expect(mocks.removeSource).toHaveBeenCalledWith(wallet.id);
        expect(screen.queryByText(wallet.name)).toBeNull();
    });
});
