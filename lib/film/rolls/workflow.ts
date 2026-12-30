import { FilmRollStatus } from '@/lib/types';

export const FILM_ROLL_STEPS = ['film', 'processing', 'drive', 'photobook'] as const;
export type FilmRollStep = (typeof FILM_ROLL_STEPS)[number];

export function isFilmRollStep(value: string | null): value is FilmRollStep {
    return FILM_ROLL_STEPS.includes(value as FilmRollStep);
}

export function getOpeningFilmRollStep(status: FilmRollStatus, hasSyncedPhotos: boolean): FilmRollStep {
    if (status === 'PROCESSING') return 'processing';
    if (status === 'PROCESSED') return hasSyncedPhotos ? 'photobook' : 'drive';
    return 'film';
}

export const filmStageActions: Record<FilmRollStatus, { label: string; target: FilmRollStatus } | null> = {
    UNUSED: { label: 'Start shooting', target: 'SHOOTING' },
    SHOOTING: { label: 'Finish shooting', target: 'FINISHED' },
    FINISHED: { label: 'Send to lab', target: 'PROCESSING' },
    PROCESSING: { label: 'Mark as processed', target: 'PROCESSED' },
    PROCESSED: null,
};
