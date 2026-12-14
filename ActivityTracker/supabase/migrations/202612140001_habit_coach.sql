-- Reuse the private request-counter table; no conversation records are stored.
begin;
create function public.allow_habit_coach(account_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 delete from public.username_login_attempts where started_at < now() - interval '1 day';
 insert into public.username_login_attempts as a values('habit-coach:' || account_id::text, now(), 1)
 on conflict(key) do update set
   attempts=case when a.started_at < now()-interval '1 hour' then 1 else a.attempts+1 end,
   started_at=case when a.started_at < now()-interval '1 hour' then now() else a.started_at end
 returning attempts into n;
 return n<=40;
end $$;
revoke all on function public.allow_habit_coach(uuid) from public,anon,authenticated;
grant execute on function public.allow_habit_coach(uuid) to service_role;
commit;
