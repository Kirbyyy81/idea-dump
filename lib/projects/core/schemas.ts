import { normalizeDate } from '@/shared/date';
import type { Priority, ProjectTimeline } from '@/lib/types';

const PROJECT_PRIORITIES: readonly Priority[] = ['low', 'medium', 'high'];

export interface ProjectCreateCommand extends ProjectTimeline {
    title: string;
    description: string | null;
    prd_content: string | null;
    github_url: string | null;
    deploy_url: string | null;
    priority: Priority;
}

export interface ProjectUpdateCommand extends Partial<ProjectTimeline> {
    title?: string;
    description?: string | null;
    prd_content?: string | null;
    github_url?: string | null;
    deploy_url?: string | null;
    priority?: Priority;
    completed?: boolean;
    archived?: boolean;
}

export interface ProjectIngestCommand {
    title: string;
    description: string | null;
    prd_content: string | null;
    tags: string[];
}

export interface ProjectValidationError {
    error: {
        message: string;
        fieldErrors?: Record<string, string>;
    };
}

export type ProjectValidationResult<T> = { data: T } | ProjectValidationError;
export type ProjectUpdateValidationResult = {
    id: string;
    data: ProjectUpdateCommand;
} | ProjectValidationError;

function validationError(message: string, fieldErrors?: Record<string, string>): ProjectValidationError {
    return {
        error: {
            message,
            ...(fieldErrors ? { fieldErrors } : {}),
        },
    };
}

export async function readProjectRequestBody(request: Request): Promise<ProjectValidationResult<unknown>> {
    try {
        return { data: await request.json() };
    } catch {
        return validationError('Request body must be valid JSON');
    }
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredText(value: unknown) {
    return typeof value === 'string' ? value.trim() : '';
}

function nullableText(value: unknown) {
    if (value === null || value === '') return null;
    return typeof value === 'string' ? value.trim() || null : undefined;
}

function isPriority(value: unknown): value is Priority {
    return typeof value === 'string' && PROJECT_PRIORITIES.includes(value as Priority);
}

export function parseProjectId(value: unknown): ProjectValidationResult<string> {
    const id = requiredText(value);
    return id ? { data: id } : validationError('Project ID is required', { id: 'Project ID is required' });
}

export function parseProjectLookupQuery(searchParams: URLSearchParams): ProjectValidationResult<{
    id?: string;
}> {
    const id = searchParams.get('id');
    if (id === null || id === '') return { data: {} };

    const parsedId = parseProjectId(id);
    if ('error' in parsedId) return parsedId;

    return { data: { id: parsedId.data } };
}

export function parseProjectTimeline(body: Record<string, unknown>): ProjectValidationResult<ProjectTimeline> {
    const type = body.project_type;
    if (type !== 'hackathon' && type !== 'personal' && type !== 'academic') {
        return validationError('Choose a project type.', { project_type: 'Choose a project type.' });
    }

    const event = requiredText(body.hackathon_name);
    if (type === 'hackathon' && !event) {
        return validationError('Enter the hackathon name.', { hackathon_name: 'Enter the hackathon name.' });
    }
    const start = normalizeDate(body.start_date);
    if (!start) return validationError('Choose a start date.', { start_date: 'Choose a start date.' });
    const end = normalizeDate(body.end_date);
    if (body.end_date != null && body.end_date !== '' && !end) {
        return validationError('Invalid end date.', { end_date: 'Choose a valid end date.' });
    }
    if (end && end < start) {
        const message = 'End date must be on or after the start date.';
        return validationError(message, { end_date: message });
    }

    return { data: {
        project_type: type, hackathon_name: type === 'hackathon' ? event : null,
        start_date: start, end_date: end,
    } };
}

export function parseCreateProject(body: unknown): ProjectValidationResult<ProjectCreateCommand> {
    if (!isRecord(body)) return validationError('Request body must be an object');

    const title = requiredText(body.title);
    if (!title) return validationError('Title is required', { title: 'Title is required' });
    if (body.priority !== undefined && !isPriority(body.priority)) {
        return validationError('Priority must be low, medium, or high', {
            priority: 'Priority must be low, medium, or high',
        });
    }

    for (const field of ['description', 'prd_content', 'github_url', 'deploy_url'] as const) {
        if (body[field] !== undefined && nullableText(body[field]) === undefined) {
            return validationError(`${field} must be a string or null`, {
                [field]: `${field} must be a string or null`,
            });
        }
    }

    const timeline = parseProjectTimeline(body);
    if ('error' in timeline) return timeline;
    return {
        data: {
            ...timeline.data,
            title,
            description: nullableText(body.description) ?? null,
            prd_content: nullableText(body.prd_content) ?? null,
            github_url: nullableText(body.github_url) ?? null,
            deploy_url: nullableText(body.deploy_url) ?? null,
            priority: isPriority(body.priority) ? body.priority : 'medium',
        },
    };
}

export function parseProjectIngest(body: unknown): ProjectValidationResult<ProjectIngestCommand> {
    if (!isRecord(body)) return validationError('Request body must be an object');

    const title = requiredText(body.title);
    if (!title) return validationError('Title is required', { title: 'Title is required' });

    for (const field of ['description', 'prd_content'] as const) {
        if (body[field] !== undefined && nullableText(body[field]) === undefined) {
            return validationError(`${field} must be a string or null`, {
                [field]: `${field} must be a string or null`,
            });
        }
    }

    if (body.tags !== undefined && !Array.isArray(body.tags)) {
        return validationError('tags must be an array of strings', {
            tags: 'tags must be an array of strings',
        });
    }
    if (Array.isArray(body.tags) && body.tags.some((tag) => typeof tag !== 'string')) {
        return validationError('tags must be an array of strings', {
            tags: 'tags must be an array of strings',
        });
    }

    return {
        data: {
            title,
            description: nullableText(body.description) ?? null,
            prd_content: nullableText(body.prd_content) ?? null,
            tags: Array.isArray(body.tags)
                ? body.tags.map((tag) => tag.trim()).filter(Boolean)
                : [],
        },
    };
}

export function parseUpdateProject(body: unknown): ProjectUpdateValidationResult {
    if (!isRecord(body)) return validationError('Request body must be an object');

    const id = parseProjectId(body.id);
    if ('error' in id) return id;

    const data: ProjectUpdateCommand = {};
    // Timeline edits replace the group together. Status-only updates leave it intact.
    if (['project_type', 'hackathon_name', 'start_date', 'end_date'].some(key => key in body)) {
        const timeline = parseProjectTimeline(body);
        if ('error' in timeline) return timeline;
        Object.assign(data, timeline.data);
    }
    if (body.title !== undefined) {
        const title = requiredText(body.title);
        if (!title) return validationError('Title is required', { title: 'Title is required' });
        data.title = title;
    }

    for (const field of ['description', 'prd_content', 'github_url', 'deploy_url'] as const) {
        if (body[field] === undefined) continue;
        const value = nullableText(body[field]);
        if (value === undefined) {
            return validationError(`${field} must be a string or null`, {
                [field]: `${field} must be a string or null`,
            });
        }
        data[field] = value;
    }

    if (body.priority !== undefined) {
        if (!isPriority(body.priority)) {
            return validationError('Priority must be low, medium, or high', {
                priority: 'Priority must be low, medium, or high',
            });
        }
        data.priority = body.priority;
    }
    if (body.completed !== undefined) {
        if (typeof body.completed !== 'boolean') {
            return validationError('completed must be a boolean', { completed: 'completed must be a boolean' });
        }
        data.completed = body.completed;
    }
    if (body.archived !== undefined) {
        if (typeof body.archived !== 'boolean') {
            return validationError('archived must be a boolean', { archived: 'archived must be a boolean' });
        }
        data.archived = body.archived;
    }

    return { id: id.data, data };
}
