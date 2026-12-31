import Link from 'next/link';
import { ChevronRight, Folder, GraduationCap, Lightbulb, Trophy } from 'lucide-react';
import type { Project } from '@/lib/types';
import { projectDates, projectHeading, projectTypeLabels } from '@/lib/projects/core/timeline';

const appearance = {
    hackathon: { Icon: Trophy, color: 'bg-pastel-yellow' },
    personal: { Icon: Lightbulb, color: 'bg-pastel-olive' },
    academic: { Icon: GraduationCap, color: 'bg-pastel-blue' },
    other: { Icon: Folder, color: 'bg-bg-subtle' },
};

export function ProjectCard({ project }: { project: Project }) {
    const type = project.project_type;
    const { Icon, color } = appearance[type ?? 'other'];
    const dates = projectDates(project);
    return (
        <Link href={`/projects/${project.id}`}
            className="card flex min-w-0 items-center gap-3 p-4 hover:bg-bg-subtle focus-visible:outline-2 sm:gap-4 sm:p-5">
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl border border-border-subtle ${color}`}>
                <Icon aria-hidden size={20} />
            </span>
            <div className="min-w-0 flex-1">
                <h3 className="font-heading font-bold [overflow-wrap:anywhere]">{projectHeading(project)}</h3>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-secondary">
                    {dates && <span>{dates}</span>}
                    {type && <span className="text-xs font-semibold">{projectTypeLabels[type]}</span>}
                    {project.archived && <span className="text-xs font-semibold">Archived</span>}
                </div>
            </div>
            <ChevronRight aria-hidden size={16} className="shrink-0 text-text-secondary" />
        </Link>
    );
}
