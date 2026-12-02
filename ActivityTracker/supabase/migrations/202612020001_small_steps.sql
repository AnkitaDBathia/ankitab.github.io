begin;
alter table public.activities add column small_step text not null default '' check(length(small_step)<=200);
alter table public.activity_items add column small_step text not null default '' check(length(small_step)<=200);
alter table public.activity_logs drop constraint activity_logs_entry_type_check;
alter table public.activity_logs add constraint activity_logs_entry_type_check check(entry_type in ('performed','used','started'));
alter table public.activity_logs add column small_step_snapshot text;
create function public.validate_small_step() returns trigger language plpgsql set search_path='' as $$
declare a public.activities; step text;
begin
 if tg_op='UPDATE' and old.entry_type<>new.entry_type then raise exception 'Entry type cannot change'; end if;
 if new.entry_type='started' then
  select * into a from public.activities where id=new.activity_id and user_id=new.user_id for update;
  step:=a.small_step;
  if new.item_id is not null then select small_step into step from public.activity_items where id=new.item_id and user_id=new.user_id; end if;
  if a.habit_type<>'build' or coalesce(trim(step),'')='' then raise exception 'Configure a small starting step first'; end if;
  if tg_op='INSERT' then new.small_step_snapshot:=step; else new.small_step_snapshot:=old.small_step_snapshot; end if;
  new.values:='{}'; new.quantity_field_id:=null; new.field_snapshot:='[]'; new.measurement_unit:=null;
  new.outcome:=null;
 end if;
 return new;
end $$;
-- Existing validators establish ownership, dates and immutable identities first.
create trigger zy_small_step before insert or update on public.activity_logs for each row execute function public.validate_small_step();
create unique index one_small_step_per_day on public.activity_logs(activity_id,coalesce(item_id,'00000000-0000-0000-0000-000000000000'::uuid),habit_day) where entry_type='started';
create or replace function public.guard_balance() returns trigger language plpgsql set search_path='' as $$
declare a public.activities; enabled boolean; balance numeric; r public.activity_logs; amount numeric;
begin
 if tg_op='DELETE' then r:=old; else r:=new; end if;
 select * into a from public.activities where id=r.activity_id for update;
 if tg_op<>'INSERT' and old.entry_type='used' then raise exception 'Usage records cannot be edited or deleted'; end if;
 if tg_op='UPDATE' and old.entry_type<>new.entry_type then raise exception 'Entry type cannot change'; end if;
 if r.entry_type='started' then
  if tg_op='DELETE' then return old; end if;
  return new;
 end if;
 enabled:=a.balance_enabled;
 if r.item_id is not null then select balance_enabled into enabled from public.activity_items where id=r.item_id; end if;
 if tg_op<>'DELETE' and new.entry_type='used' then
  if not enabled or a.habit_type<>'build' or a.quantity_field_id is null then raise exception 'Enable a quantity balance first'; end if;
  if jsonb_typeof(new.values->a.quantity_field_id) is distinct from 'number' then raise exception 'Enter a numeric amount'; end if;
  amount:=(new.values->>a.quantity_field_id)::numeric;
  if amount is null or amount<=0 then raise exception 'Enter a positive amount'; end if;
 end if;
 if enabled or exists(select 1 from public.activity_logs where activity_id=r.activity_id and item_id is not distinct from r.item_id and entry_type='used') then
  select coalesce(sum((values->>quantity_field_id)::numeric * case when entry_type='used' then -1 else 1 end),0) into balance
   from public.activity_logs where activity_id=r.activity_id and item_id is not distinct from r.item_id and id<>r.id;
  if tg_op<>'DELETE' then
   amount:=(new.values->>new.quantity_field_id)::numeric;
   if amount is null or amount<0 then raise exception 'Balance entries need a nonnegative quantity'; end if;
   balance:=balance+amount*case when new.entry_type='used' then -1 else 1 end;
  end if;
  if balance<0 then raise exception 'Amount exceeds available balance'; end if;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
commit;
