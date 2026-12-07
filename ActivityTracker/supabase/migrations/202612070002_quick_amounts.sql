-- Run once before deploying custom item quick-add amounts.
begin;
alter table public.activity_items
  add column quick_amounts numeric[] not null default '{}'
  check (
    cardinality(quick_amounts) <= 6
    and (cardinality(quick_amounts) = 0 or array_ndims(quick_amounts) = 1)
    and array_position(quick_amounts, null) is null
    and 0 < all(quick_amounts)
    and 'Infinity'::numeric > all(quick_amounts)
  );
commit;
