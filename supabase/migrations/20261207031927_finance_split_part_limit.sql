begin;

set local lock_timeout = '10s';

alter table finance_private.transaction_split_parts
    drop constraint transaction_split_parts_position_check,
    add constraint transaction_split_parts_position_check check (position between 1 and 10);

do $patch$
declare
    writer regprocedure;
    definition text;
begin
    foreach writer in array array[
        'public.finance_save_transaction_split(uuid,uuid,text,jsonb)'::regprocedure,
        'public.finance_update_split_transaction(uuid,uuid,text,jsonb,jsonb)'::regprocedure
    ] loop
        definition := pg_get_functiondef(writer);
        if strpos(definition, 'jsonb_array_length(p_parts) not between 2 and 3') = 0
            or strpos(definition, 'Choose two or three parts') = 0 then
            raise exception 'Unexpected split writer definition: %', writer;
        end if;

        execute replace(
            replace(definition, 'jsonb_array_length(p_parts) not between 2 and 3',
                'jsonb_array_length(p_parts) not between 2 and 10'),
            'Choose two or three parts', 'Choose 2 to 10 parts'
        );
    end loop;

    definition := pg_get_functiondef('finance_private.check_split_total(uuid,uuid)'::regprocedure);
    if strpos(definition, 'part_count not between 2 and 3') = 0 then
        raise exception 'Unexpected split total check definition';
    end if;

    execute replace(definition, 'part_count not between 2 and 3', 'part_count not between 2 and 10');
end
$patch$;

notify pgrst, 'reload schema';

commit;
