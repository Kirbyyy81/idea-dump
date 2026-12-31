import { describe, expect, it } from 'vitest';
import {
    parseCreateProject,
    parseProjectIngest,
    parseUpdateProject,
} from '@/lib/projects/core/schemas';

describe('project schemas', () => {
    it('normalizes a project creation request', () => {
        expect(parseCreateProject({
            title: ' Project ',
            project_type: 'hackathon',
            hackathon_name: ' Launch 2025 ',
            start_date: '2025-02-28',
            end_date: '2025-03-02',
            description: ' Details ',
            priority: 'high',
        })).toEqual({
            data: {
                title: 'Project',
                project_type: 'hackathon',
                hackathon_name: 'Launch 2025',
                start_date: '2025-02-28',
                end_date: '2025-03-02',
                description: 'Details',
                prd_content: null,
                github_url: null,
                deploy_url: null,
                priority: 'high',
            },
        });
    });

    it('validates project updates and ingest payloads', () => {
        expect(parseUpdateProject({ id: 'project-1', completed: true })).toEqual({
            id: 'project-1',
            data: { completed: true },
        });
        expect(parseProjectIngest({
            title: 'Imported',
            tags: [' ai ', '', 'web'],
        })).toEqual({
            data: {
                title: 'Imported',
                description: null,
                prd_content: null,
                tags: ['ai', 'web'],
            },
        });
        expect(parseProjectIngest({ title: 'Imported', tags: ['ok', 3] })).toEqual({
            error: {
                message: 'tags must be an array of strings',
                fieldErrors: { tags: 'tags must be an array of strings' },
            },
        });
    });

    it('returns field errors for invalid project form values', () => {
        expect(parseCreateProject({ title: '', priority: 'urgent' })).toEqual({
            error: {
                message: 'Title is required',
                fieldErrors: { title: 'Title is required' },
            },
        });
    });
});

describe('project dates and types', () => {
    const project = { title: 'Demo', project_type: 'personal', start_date: '2024-02-29' };

    it.each([
        { project_type: undefined }, { project_type: 'work' },
        { project_type: 'hackathon', hackathon_name: '   ' },
        { start_date: '2025-02-29' }, { start_date: '2025-05' },
        { end_date: '2024-02-28' }, { end_date: '2024-13-01' },
    ])('rejects invalid create and edit fields %j', fields => {
        const input = { ...project, ...fields };
        expect(parseCreateProject(input)).toHaveProperty('error.fieldErrors');
        expect(parseUpdateProject({ id: 'one', ...input })).toHaveProperty('error.fieldErrors');
    });

    it('clears stale event details when editing a project without touching other fields', () => {
        expect(parseUpdateProject({ id: 'one', ...project, hackathon_name: 'Old', end_date: '' }))
            .toEqual({ id: 'one', data: { ...project, hackathon_name: null, end_date: null } });
    });
});
