alter table public.film_rolls
    add column product_type text not null default 'ROLL'
        check (product_type in ('ROLL', 'DISPOSABLE')),
    add column exposures integer check (exposures > 0),
    add column has_flash boolean,
    add column purchase_date date,
    add constraint film_rolls_product_camera_check check (
        (product_type = 'ROLL' and has_flash is null)
        or (product_type = 'DISPOSABLE' and camera_id is null)
    );

-- These single-use models were previously listed as rolls. Preserve existing camera links and stages.
update public.film_rolls
set product_type = 'DISPOSABLE', has_flash = true
where camera_id is null and (
    (lower(trim(brand)) = 'kodak' and lower(trim(film_name)) = 'funsaver')
    or (lower(trim(brand)) = 'fujifilm' and lower(trim(film_name)) in ('simple ace', 'quicksnap flash 400'))
);
