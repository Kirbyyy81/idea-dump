alter table public.film_rolls
    drop constraint film_rolls_status_check,
    add constraint film_rolls_status_check
        check (status in ('UNUSED', 'SHOOTING', 'FINISHED', 'PROCESSING', 'PROCESSED'));
