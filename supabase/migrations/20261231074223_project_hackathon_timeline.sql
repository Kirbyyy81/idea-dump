-- Existing records and external title-only imports may have no timeline details.
alter table public.projects
    add column project_type text,
    add column hackathon_name text,
    add column start_date date,
    add column end_date date,
    add constraint projects_timeline_check check (
        (project_type is null and start_date is null and end_date is null and hackathon_name is null)
        or (
            project_type is not null and project_type in ('hackathon', 'personal', 'academic')
            and start_date is not null
            and (end_date is null or end_date >= start_date)
            and case when project_type = 'hackathon'
                then hackathon_name is not null and hackathon_name ~ '[^[:space:]]'
                else hackathon_name is null
            end
        )
    );
