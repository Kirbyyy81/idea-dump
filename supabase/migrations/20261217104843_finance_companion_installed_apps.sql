alter table public.finance_notification_events
  drop constraint finance_notification_events_source_package_check,
  add constraint finance_notification_events_source_package_check check (
    char_length(source_package) <= 255 and source_package ~ '^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$'
  );

alter table public.finance_notification_patterns
  drop constraint finance_notification_patterns_source_package_check,
  add constraint finance_notification_patterns_source_package_check check (
    source_package = '*' or (
      char_length(source_package) <= 255 and source_package ~ '^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$'
    )
  );
