import { describe, expect, it } from 'vitest';
import { groupProjects, projectDates, projectHeading } from '@/lib/projects/core/timeline';
import type { Project } from '@/lib/types';

const project: Project = {
    id: 'a', user_id: 'owner', title: 'Map', project_type: 'hackathon', hackathon_name: 'Camp',
    start_date: '2024-12-31', end_date: '2025-01-02', created_at: '2026-01-01', updated_at: '2026-05-05',
    archived: true, completed: false, priority: 'medium', github_url: null, description: null, prd_content: null,
};

describe('project timeline', () => {
    it('groups once by start month, newest first, without reordering the source list', () => {
        const earlier = { ...project, id: 'b', start_date: '2024-12-12', end_date: null };
        const later = { ...project, id: 'c', start_date: '2025-01-01', updated_at: '2025-01-01' };
        const rows = [earlier, project, later];
        expect(groupProjects(rows)).toEqual([
            ['January 2025', [later]],
            ['December 2024', [project, earlier]],
        ]);
        expect(rows.map(row => row.id)).toEqual(['b', 'a', 'c']);
    });

    it('shows both years on a cross-year range and only one date for a single day', () => {
        expect(projectHeading(project)).toBe('Camp - Map');
        expect(projectDates(project)).toMatch(/31 December 2024.*2 January 2025/);
        expect(projectDates({ ...project, end_date: project.start_date })).toBe('31 December 2024');
    });

    it('keeps old imports accessible without guessing their dates or type', () => {
        const imported = { ...project, project_type: null, hackathon_name: null, start_date: null, end_date: null };
        expect(groupProjects([imported])).toEqual([['Undated', [imported]]]);
        expect(projectHeading(imported)).toBe('Map');
        expect(projectDates(imported)).toBeNull();
    });
});
