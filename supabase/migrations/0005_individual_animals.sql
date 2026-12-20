-- HerdSense AI: one animal row and one virtual device (all sensor types) per animal the farmer enters.
-- Run once in the Supabase SQL Editor.

-- 1) Farmer adds N animals of one species: creates N rows, each gets its own virtual device via the existing trigger.
create or replace function public.add_animals(p_species text, p_count integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_farm uuid;
  v_prefix text;
  v_start integer;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_species not in ('cattle','buffalo','goat','sheep','poultry') then raise exception 'bad species'; end if;
  if p_count is null or p_count < 1 or p_count > 500 then raise exception 'count must be 1 to 500'; end if;

  select fm.farm_id into v_farm from public.farm_members fm
    where fm.user_id = auth.uid() and fm.member_role in ('owner','manager')
    order by fm.created_at limit 1;
  if v_farm is null then
    insert into public.farms (owner_id, name) values (auth.uid(), 'My Farm') returning id into v_farm;
  end if;

  v_prefix := case p_species when 'cattle' then 'COW' when 'buffalo' then 'BUF' when 'goat' then 'GOT' when 'sheep' then 'SHP' else 'HEN' end;
  select coalesce(max(substring(a.tag_id from '[0-9]+$')::integer), 0) into v_start
    from public.animals a
    where a.farm_id = v_farm and a.tag_id ~ ('^' || v_prefix || '-[0-9]+$');

  insert into public.animals (farm_id, tag_id, species, tracking_mode, flock_size, registered_via)
  select v_farm, v_prefix || '-' || lpad((v_start + g)::text, 3, '0'), p_species, 'individual', 1, 'manual'
  from generate_series(1, p_count) g;

  return p_count;
end $$;

revoke all on function public.add_animals(text, integer) from public, anon, authenticated;
grant execute on function public.add_animals(text, integer) to authenticated;

-- 2) Split every existing group row (flock_size > 1) into individual animals.
do $$
declare
  r record;
begin
  for r in select id, farm_id, tag_id, species, flock_size from public.animals where flock_size > 1 loop
    insert into public.animals (farm_id, tag_id, species, tracking_mode, flock_size, registered_via)
    select r.farm_id, r.tag_id || '-' || g, r.species, 'individual', 1, 'manual'
    from generate_series(2, r.flock_size) g
    on conflict do nothing;
    update public.animals set flock_size = 1, tracking_mode = 'individual' where id = r.id;
  end loop;
end $$;

-- 3) Make sure every animal has a device.
insert into public.virtual_devices (device_code, animal_id, farm_id, source, status, interval_seconds, scenario)
select 'VD-' || upper(substr(replace(a.id::text, '-', ''), 1, 10)), a.id, a.farm_id, 'simulated', 'active', 30, 'normal'
from public.animals a
where not exists (select 1 from public.virtual_devices d where d.animal_id = a.id)
on conflict do nothing;
