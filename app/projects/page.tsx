'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/organisms/AppShell';
import { ProjectCard } from './_components/ProjectCard';
import { Project, Status, statusConfig, inferStatus } from '@/lib/types';
import { Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/atoms/Input';
import { SelectMenu } from '@/components/atoms/SelectMenu';
import { SelectOptionButton } from '@/components/atoms/SelectOptionButton';
import { SelectTrigger } from '@/components/atoms/SelectTrigger';
import { groupProjects, projectHeading } from '@/lib/projects/core/timeline';
import { iconMap } from '@/lib/projects/icons';
import { listProjects } from '@/lib/projects/core/client';

export default function ProjectsPage() {
    const [projects, setProjects] = useState<Project[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [hackathonsOnly, setHackathonsOnly] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedStatuses, setSelectedStatuses] = useState<Status[]>([]);
    const [isStatusFilterOpen, setIsStatusFilterOpen] = useState(false);
    const statusFilterRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        async function fetchProjects() {
            try {
                setProjects(await listProjects());
            } catch (err) {
                setError(err instanceof Error ? err.message : 'An error occurred');
            } finally {
                setIsLoading(false);
            }
        }

        void fetchProjects();
    }, []);

    useEffect(() => {
        if (!isStatusFilterOpen) return;

        function handlePointerDown(event: PointerEvent) {
            if (!statusFilterRef.current?.contains(event.target as Node)) {
                setIsStatusFilterOpen(false);
            }
        }

        document.addEventListener('pointerdown', handlePointerDown);
        return () => document.removeEventListener('pointerdown', handlePointerDown);
    }, [isStatusFilterOpen]);

    const groups = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        return groupProjects(projects.filter(project => {
            if (hackathonsOnly && project.project_type !== 'hackathon') return false;
            if (selectedStatuses.length && !selectedStatuses.includes(inferStatus(project))) return false;
            return projectHeading(project).toLowerCase().includes(query)
                || project.description?.toLowerCase().includes(query);
        }));
    }, [projects, searchQuery, selectedStatuses, hackathonsOnly]);

    const statusCounts = useMemo(() => {
        const counts: Record<string, number> = { all: projects.length };
        projects.forEach((project) => {
            const status = inferStatus(project);
            counts[status] = (counts[status] || 0) + 1;
        });
        return counts;
    }, [projects]);

    const statusFilterLabel = useMemo(() => {
        if (selectedStatuses.length === 0) return `All statuses (${projects.length})`;
        if (selectedStatuses.length === 1) {
            const status = selectedStatuses[0];
            return `${statusConfig[status].label} (${statusCounts[status] || 0})`;
        }
        return `${selectedStatuses.length} statuses selected`;
    }, [projects.length, selectedStatuses, statusCounts]);

    const toggleStatus = (status: Status) => {
        setSelectedStatuses((current) =>
            current.includes(status)
                ? current.filter((item) => item !== status)
                : [...current, status]
        );
    };

    if (error) {
        return (
            <AppShell contentClassName="p-5 md:p-8">
                <div className="flex min-h-[60vh] flex-col items-center justify-center">
                    <p className="text-error mb-4">{error}</p>
                    <Button onClick={() => window.location.reload()}>
                        Retry
                    </Button>
                </div>
            </AppShell>
        );
    }

    return (
        <AppShell
            projects={projects}
            isLoading={isLoading}
            loadingMessage="Loading projects..."
            pageTitle="Projects"
            headerAction={
                <Link href="/projects/new" className="btn-primary shrink-0">
                    <Plus aria-hidden size={18} /> Add project
                </Link>
            }
        >
            <div>
                <div className="mb-7 grid items-center gap-3 sm:grid-cols-[1fr_190px] lg:grid-cols-[auto_minmax(0,1fr)_190px]">
                    <div role="group" aria-label="Project filter" className="flex gap-1 rounded-full border border-border-subtle bg-bg-subtle p-1 sm:col-span-2 sm:w-fit lg:col-span-1">
                        <Button variant={hackathonsOnly ? 'ghost' : 'primary'} aria-pressed={!hackathonsOnly}
                            className="flex-1 whitespace-nowrap" onClick={() => setHackathonsOnly(false)}>All projects</Button>
                        <Button variant={hackathonsOnly ? 'primary' : 'ghost'} aria-pressed={hackathonsOnly}
                            className="flex-1" onClick={() => setHackathonsOnly(true)}>Hackathons</Button>
                    </div>
                    <div className="relative min-w-0">
                        <Search
                            size={18}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
                        />
                        <Input
                            type="text"
                            aria-label="Search projects"
                            placeholder="Search projects or hackathons"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="input w-full pl-10 pr-10"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
                                aria-label="Clear search"
                            >
                                <X size={16} />
                            </button>
                        )}
                    </div>

                    <div ref={statusFilterRef} className="relative" onKeyDown={e => {
                        if (e.key === 'Escape') {
                            setIsStatusFilterOpen(false);
                            statusFilterRef.current?.querySelector('button')?.focus();
                        }
                    }}>
                        <SelectTrigger open={isStatusFilterOpen} onClick={() => setIsStatusFilterOpen(!isStatusFilterOpen)}
                            aria-haspopup="listbox" aria-expanded={isStatusFilterOpen}>
                            {statusFilterLabel}
                        </SelectTrigger>
                        {isStatusFilterOpen && (
                            <SelectMenu role="listbox" aria-label="Status" aria-multiselectable="true"
                                className="absolute right-0 mt-2 w-full">
                                <SelectOptionButton role="option" selected={!selectedStatuses.length}
                                    aria-selected={!selectedStatuses.length} onClick={() => setSelectedStatuses([])}>
                                    All statuses ({statusCounts.all})
                                </SelectOptionButton>
                                {(Object.keys(statusConfig) as Status[]).map(status => {
                                    const { label, icon } = statusConfig[status];
                                    const Icon = iconMap[icon];
                                    const selected = selectedStatuses.includes(status);
                                    return (
                                        <SelectOptionButton key={status} role="option" selected={selected}
                                            aria-selected={selected} onClick={() => toggleStatus(status)}>
                                            <span className="flex items-center gap-2">
                                                {Icon && <Icon size={14} />}
                                                {label} ({statusCounts[status] || 0})
                                            </span>
                                        </SelectOptionButton>
                                    );
                                })}
                            </SelectMenu>
                        )}
                    </div>
                </div>

                {groups.length === 0 ? (
                    <div className="text-center py-12 text-text-muted">
                        {projects.length === 0 ? (
                            <>
                                <p>No projects yet.</p>
                                <p className="mt-2">Create your first project to get started.</p>
                            </>
                        ) : (
                            <>
                                <p>No projects match your filters.</p>
                                <button
                                    onClick={() => {
                                        setSearchQuery('');
                                        setHackathonsOnly(false);
                                        setSelectedStatuses([]);
                                    }}
                                    className="mt-2 text-accent-rose hover:underline"
                                >
                                    Clear filters
                                </button>
                            </>
                        )}
                    </div>
                ) : (
                    <div aria-label="Project timeline" role="region">
                        {groups.map(([month, entries]) => (
                            <section key={month} className="relative ml-2 border-l border-border-default pb-7 pl-6 last:pb-0 lg:grid lg:grid-cols-[9rem_minmax(0,1fr)] lg:gap-4">
                                <span aria-hidden className="absolute -left-[7px] top-1.5 size-[13px] rounded-full border-[3px] border-bg-shell bg-action-primary ring-1 ring-border-default lg:top-7" />
                                <h2 className="mb-3 font-heading font-bold lg:mt-6">{month}</h2>
                                <div className="grid min-w-0 gap-3">
                                    {entries.map(project => <ProjectCard key={project.id} project={project} />)}
                                </div>
                            </section>
                        ))}
                    </div>
                )}
            </div>
        </AppShell>
    );
}
