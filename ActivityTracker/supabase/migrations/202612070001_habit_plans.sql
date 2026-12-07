-- Run once before deploying the When / Where frontend.
-- Routine cues are optional current guidance; they do not change historical goals.
begin;
alter table public.activities
  add column plan_when text not null default '' check (length(plan_when) <= 200),
  add column plan_where text not null default '' check (length(plan_where) <= 200);
alter table public.activity_items
  add column plan_when text not null default '' check (length(plan_when) <= 200),
  add column plan_where text not null default '' check (length(plan_where) <= 200);
commit;
