'use client';

import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import type { CreateProjectInput, Project } from '@/lib/types';
import { parseProjectTimeline } from '@/lib/projects/core/schemas';
import { projectTypeLabels } from '@/lib/projects/core/timeline';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { DatePicker } from '@/components/atoms/DatePicker';
import { Input } from '@/components/atoms/Input';
import { Select } from '@/components/atoms/Select';

interface ProjectFormProps {
    initialData?: Project;
    onSubmit: (data: CreateProjectInput) => Promise<void>;
    isSubmitting?: boolean;
    submitLabel?: string;
    onCancel: () => void;
    serverErrors?: Record<string, string>;
}

const typeOptions = Object.entries(projectTypeLabels).map(([value, label]) => ({ value, label }));

export function ProjectForm({
    initialData, onSubmit, isSubmitting, submitLabel, onCancel, serverErrors,
}: ProjectFormProps) {
    const [title, setTitle] = useState(initialData?.title ?? '');
    const [type, setType] = useState(initialData?.project_type ?? '');
    const [event, setEvent] = useState(initialData?.hackathon_name ?? '');
    const [start, setStart] = useState(initialData?.start_date ?? '');
    const [end, setEnd] = useState(initialData?.end_date ?? '');
    const [errors, setErrors] = useState<Record<string, string>>({});

    useEffect(() => setErrors(serverErrors ?? {}), [serverErrors]);

    function change(set: (value: string) => void) {
        return (value: string) => {
            set(value);
            setErrors({});
        };
    }

    async function save() {
        if (!title.trim()) return setErrors({ title: 'Enter a project name.' });
        const timeline = parseProjectTimeline({
            project_type: type, hackathon_name: event, start_date: start, end_date: end,
        });
        if ('error' in timeline) return setErrors(timeline.error.fieldErrors ?? {});
        await onSubmit({ title: title.trim(), ...timeline.data });
    }

    return (
        <form noValidate onSubmit={e => { e.preventDefault(); void save(); }}>
            <Card className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
                <Input label="Project name" required value={title} onValueChange={change(setTitle)}
                    errorMessage={errors.title} />
                <Select label="Project type" ariaLabel="Project type" required options={typeOptions}
                    placeholder="Choose a type" value={type} onChange={change(setType)}
                    errorMessage={errors.project_type} />
                {type === 'hackathon' && (
                    <Input label="Hackathon name" required value={event} onValueChange={change(setEvent)}
                        containerClassName="sm:col-span-2" errorMessage={errors.hackathon_name} />
                )}
                <DatePicker label="Start date" ariaLabel="Start date" required yearNavigation
                    value={start} onChange={change(setStart)} errorMessage={errors.start_date} />
                <DatePicker label="End date" ariaLabel="End date" clearable yearNavigation initialMonth={start}
                    value={end} onChange={change(setEnd)} errorMessage={errors.end_date} />
            </Card>
            <div className="flex gap-3 pt-5">
                <Button type="submit" isLoading={isSubmitting} icon={<Save size={16} />}>{submitLabel}</Button>
                <Button type="button" variant="secondary" disabled={isSubmitting} onClick={onCancel}>Cancel</Button>
            </div>
        </form>
    );
}
