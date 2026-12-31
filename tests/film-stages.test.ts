import type { FilmRoll } from '@/lib/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseFilmRollCreate, parseFilmRollUpdate } from '@/lib/film/core/schemas';
import { filmStageActions } from '@/lib/film/rolls/workflow';
import { normalizeFilmRollStatus, getStoredFilmRollStatuses } from '@/lib/film/rolls/status';
import { updateFilmRollForUser } from '@/lib/film/core/service';
import { findFilmRollForUser, updateFilmRoll } from '@/lib/film/core/repository';

vi.mock('@/lib/film/core/repository', () => ({
    findFilmRollForUser: vi.fn(),
    updateFilmRoll: vi.fn(),
}));

describe('film stages', () => {
    beforeEach(() => vi.resetAllMocks());

    it.each([
        ['DISPOSABLE', { camera_id: 'slr' }, 'Disposable cameras cannot be assigned to another camera'],
        ['ROLL', { has_flash: false }, 'Flash is only for disposable cameras'],
    ] as const)('rejects incompatible fields when editing a %s', async (product_type, fields, error) => {
        vi.mocked(findFilmRollForUser).mockResolvedValue({ id: 'roll', product_type, status: 'UNUSED' } as FilmRoll);
        await expect(updateFilmRollForUser('owner', { id: 'roll', ...fields })).rejects.toThrow(error);
        expect(updateFilmRoll).not.toHaveBeenCalled();
    });

    it('reports a conflict when photo sync finishes before a lab edit is written', async () => {
        vi.mocked(findFilmRollForUser).mockResolvedValue({ id: 'roll', status: 'FINISHED', product_type: 'ROLL' } as FilmRoll);
        vi.mocked(updateFilmRoll).mockResolvedValue(null);
        await expect(updateFilmRollForUser('owner', { id: 'roll', lab_name: 'Lab' })).rejects.toMatchObject({ status: 409 });
        expect(updateFilmRoll).toHaveBeenCalledWith('owner', {
            id: 'roll', lab_name: 'Lab', status: 'PROCESSING',
        }, 'FINISHED');
    });

    it('starts unused even with a camera, frames and a legacy automatic status', () => {
        expect(parseFilmRollCreate({
            brand: 'Kodak', film_name: 'Gold', format: '35mm', iso: 200,
            camera_id: 'camera', frames_taken: 36, status: 'SHOOTING',
        })).toMatchObject({ data: { status: 'UNUSED', camera_id: 'camera' } });
    });

    it('keeps detail changes separate from stage requests', () => {
        const edit = { id: 'roll', lab_name: 'Lab', frames_taken: 27 };
        expect(parseFilmRollUpdate(edit)).toEqual({ data: edit });
        expect(parseFilmRollUpdate({ ...edit, status: 'PROCESSED' })).toHaveProperty('error');
        expect(parseFilmRollUpdate({ id: 'roll', status: 'FINISHED' })).toEqual({
            data: { id: 'roll', status: 'FINISHED' },
        });
    });

    it('includes Finished in storage, filtering and the ordered sequence', () => {
        expect(normalizeFilmRollStatus('FINISHED')).toBe('FINISHED');
        expect(getStoredFilmRollStatuses('FINISHED')).toEqual(['FINISHED']);
        expect(Object.values(filmStageActions).map(action => action?.target))
            .toEqual(['SHOOTING', 'FINISHED', 'PROCESSING', 'PROCESSED', undefined]);
    });

    it('rejects a skipped or repeated stage before writing', async () => {
        vi.mocked(findFilmRollForUser).mockResolvedValue({ id: 'roll', status: 'SHOOTING' } as FilmRoll);
        for (const status of ['PROCESSING', 'SHOOTING'] as const) {
            await expect(updateFilmRollForUser('owner', { id: 'roll', status })).rejects.toMatchObject({ status: 409 });
        }
        expect(updateFilmRoll).not.toHaveBeenCalled();
    });

    it.each(['ROLL', 'DISPOSABLE'])('starts a new %s in processing only with a nonblank lab', product_type => {
        const item = { product_type, brand: 'Kodak', film_name: 'Gold', format: '35mm', iso: 200 };
        expect(parseFilmRollCreate({ ...item, lab_name: ' Lab ' })).toMatchObject({
            data: { status: 'PROCESSING', lab_name: 'Lab' },
        });
        expect(parseFilmRollCreate({ ...item, lab_name: '  ' })).toMatchObject({
            data: { status: 'UNUSED', lab_name: null },
        });
    });

    it.each([
        ['UNUSED', null, 'Local Lab', 'PROCESSING'],
        ['SHOOTING', null, 'Local Lab', 'PROCESSING'],
        ['FINISHED', 'Other Lab', 'Local Lab', 'PROCESSING'],
        ['SHOOTING', 'Local Lab', ' Local Lab ', 'SHOOTING'],
        ['FINISHED', null, '  ', 'FINISHED'],
        ['PROCESSING', 'Local Lab', '', 'PROCESSING'],
        ['PROCESSED', 'Other Lab', 'Local Lab', 'PROCESSED'],
    ] as const)('saves a lab on %s from %s to %s with stage %s', async (status, previous, input, expected) => {
        const roll = { id: 'roll', status, lab_name: previous } as FilmRoll;
        vi.mocked(findFilmRollForUser).mockResolvedValueOnce(roll);
        vi.mocked(updateFilmRoll).mockImplementationOnce(async (_, changes) => ({ ...roll, ...changes }));
        const parsed = parseFilmRollUpdate({ id: roll.id, lab_name: input, notes: 'Updated' });
        if ('error' in parsed) throw new Error(parsed.error);

        const updated = await updateFilmRollForUser('owner', parsed.data);
        expect(updated.status).toBe(expected);
        expect(updateFilmRoll).toHaveBeenLastCalledWith('owner', {
            id: roll.id, lab_name: input.trim() || null, notes: 'Updated',
            ...(expected === status ? {} : { status: expected }),
        }, status);
    });
});
