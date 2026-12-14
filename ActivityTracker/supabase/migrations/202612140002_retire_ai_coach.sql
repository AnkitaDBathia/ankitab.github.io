-- Optional cleanup for projects that ran the former AI-coach migration.
-- Local guided setup needs no database objects beyond the existing habit tables.
begin;
drop function if exists public.allow_habit_coach(uuid);
delete from public.username_login_attempts where key like 'habit-coach:%';
commit;
