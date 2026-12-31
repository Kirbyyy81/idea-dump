import type { Project, ProjectType } from '@/lib/types';

export const projectTypeLabels = {
    hackathon: 'Hackathon',
    personal: 'Personal',
    academic: 'Academic',
} satisfies Record<ProjectType, string>;

const dateFormat = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});
const monthFormat = new Intl.DateTimeFormat('en-GB', {
    month: 'long', year: 'numeric', timeZone: 'UTC',
});

export function projectHeading(project: Project) {
    return project.project_type === 'hackathon' && project.hackathon_name
        ? `${project.hackathon_name} - ${project.title}`
        : project.title;
}

export function projectDates({ start_date: start, end_date: end }: Project) {
    if (!start) return null;
    if (!end || end === start) return dateFormat.format(new Date(start));
    return dateFormat.formatRange(new Date(start), new Date(end));
}

// Only the timeline uses event order. Sidebar and ticket choices retain their API order.
export function groupProjects(projects: Project[]) {
    const groups = new Map<string, Project[]>();
    const ordered = [...projects].sort((a, b) =>
        (b.start_date ?? '').localeCompare(a.start_date ?? '') || a.title.localeCompare(b.title)
    );
    for (const project of ordered) {
        const label = project.start_date ? monthFormat.format(new Date(project.start_date)) : 'Undated';
        const group = groups.get(label);
        if (group) group.push(project);
        else groups.set(label, [project]);
    }
    return Array.from(groups);
}
