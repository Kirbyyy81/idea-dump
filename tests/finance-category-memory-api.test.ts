import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { FinanceServiceError } from '@/lib/finance/core/errors';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), settings: vi.fn(), mappings: vi.fn() }));
vi.mock('@/lib/rbac/guards', () => ({ authorizeSessionModule: mocks.auth }));
vi.mock('@/lib/finance/categoryLearning', () => ({ categoryMemorySettings: mocks.settings, payeeCategorySettings: mocks.mappings }));
import { GET as getMappings, PATCH as setMapping } from '@/app/api/finance/payee-categories/route';
import { GET, PATCH } from '@/app/api/finance/category-memories/route';

const id = '52000000-0000-4000-8000-000000000001';
const body = { id, action: 'set', category_id: null, is_active: false, user_id: 'untrusted' };
const patch = (input: unknown = body, origin = 'https://app.test') => new NextRequest('https://app.test/api/finance/category-memories', {
    method: 'PATCH', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(input),
});
beforeEach(() => { vi.clearAllMocks(); mocks.auth.mockResolvedValue({ user: { id: 'verified' } }); mocks.settings.mockResolvedValue([]); });
describe('learned category settings API', () => {
    it('uses verified ownership for reads and mutations', async () => {
        expect((await GET()).status).toBe(200);
        expect(mocks.settings).toHaveBeenCalledWith('verified', { action: 'list' });
        expect((await PATCH(patch())).status).toBe(200);
        expect(mocks.settings).toHaveBeenCalledWith('verified', { action: 'set', id, categoryId: null, active: false });
    });
    it('blocks cross-origin and unauthorized requests before accessing memories', async () => {
        expect((await PATCH(patch(body, 'https://other.test'))).status).toBe(403);
        expect(mocks.settings).not.toHaveBeenCalled();
        mocks.auth.mockResolvedValue({ response: NextResponse.json({ error: 'Denied' }, { status: 403 }) });
        expect((await GET()).status).toBe(403);
        expect(mocks.settings).not.toHaveBeenCalled();
    });
    it.each([null, { ...body, id: 'wrong' }, { ...body, action: 'unknown' }, { ...body, category_id: 'wrong' }, { ...body, is_active: 'yes' }])('rejects invalid mutations', async input => {
        expect((await PATCH(patch(input))).status).toBe(422);
        expect(mocks.settings).not.toHaveBeenCalled();
    });
    it('maps ownership failures and hides unexpected database details', async () => {
        mocks.settings.mockRejectedValueOnce(new FinanceServiceError('Category memory not found', 404));
        expect((await PATCH(patch())).status).toBe(404);
        mocks.settings.mockRejectedValueOnce(new Error('private database detail'));
        const response = await PATCH(patch());
        expect(response.status).toBe(503);
        expect(await response.text()).not.toContain('private database detail');
    });
});

describe('manual payee mappings', () => {
    const input = { payee_id: id, direction: 'income', category_id: id };
    it('only passes verified ownership and explicit direction-specific updates', async () => {
        mocks.mappings.mockResolvedValue([]);
        expect((await getMappings()).status).toBe(200);
        expect(mocks.mappings).toHaveBeenCalledWith('verified');
        expect((await setMapping(patch({ ...input, user_id: 'other' }))).status).toBe(200);
        expect(mocks.mappings).toHaveBeenCalledWith('verified', input);
        expect((await setMapping(patch({ ...input, category_id: null }))).status).toBe(200);
        expect(mocks.mappings).toHaveBeenLastCalledWith('verified', { ...input, category_id: null });
    });
    it('rejects invalid changes, missing category choices and cross-origin requests', async () => {
        for (const invalid of [{ payee_id: 'bad' }, { direction: 'payment' }, { category_id: undefined }, { category_id: 'wrong' }]) {
            expect((await setMapping(patch({ ...input, ...invalid }))).status).toBe(422);
        }
        expect((await setMapping(patch(input, 'https://other.test'))).status).toBe(403);
        expect(mocks.mappings).not.toHaveBeenCalled();
    });
});
