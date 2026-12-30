import type { FilmRoll } from '@/lib/types';
import { describe, expect, it, vi } from 'vitest';
import { parseFilmRollCreate, parseFilmRollUpdate } from '@/lib/film/core/schemas';
import { filmStageActions } from '@/lib/film/rolls/workflow';
import { normalizeFilmRollStatus, getStoredFilmRollStatuses } from '@/lib/film/rolls/status';
import { updateFilmRollForUser } from '@/lib/film/core/service';
import { findFilmRollForUser, updateFilmRoll } from '@/lib/film/core/repository';

vi.mock('@/lib/film/core/repository', () => ({
    findFilmRollForUser: vi.fn(),
    updateFilmRoll: vi.fn(),
}));

describe('manual film stages', () => {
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
});
