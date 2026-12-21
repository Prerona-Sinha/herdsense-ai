-- HerdSense AI Phase 1: Row Level Security. Writes to machine-generated tables use the service role only.
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;
create or replace function public.is_farm_member(p_farm uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.farm_members where farm_id = p_farm and user_id = auth.uid())
$$;
create or replace function public.is_farm_manager(p_farm uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.farm_members where farm_id = p_farm and user_id = auth.uid() and member_role in ('owner','manager'))
$$;
create or replace function public.is_farm_owner(p_farm uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.farm_members where farm_id = p_farm and user_id = auth.uid() and member_role = 'owner')
$$;

-- Block users from escalating their own role
create or replace function public.protect_profile_role() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'role can only be changed by an administrator';
  end if;
  return new;
end $$;
create trigger trg_protect_role before update on public.profiles for each row execute function public.protect_profile_role();

alter table public.profiles enable row level security;
alter table public.farms enable row level security;
alter table public.farm_members enable row level security;
alter table public.animal_groups enable row level security;
alter table public.animals enable row level security;
alter table public.virtual_devices enable row level security;
alter table public.sensor_readings enable row level security;
alter table public.animal_baselines enable row level security;
alter table public.model_versions enable row level security;
alter table public.ml_predictions enable row level security;
alter table public.herd_events enable row level security;
alter table public.alerts enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_actions enable row level security;
alter table public.reports enable row level security;
alter table public.job_runs enable row level security;
alter table public.audit_logs enable row level security;

create policy profiles_select on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_insert on public.profiles for insert with check (id = auth.uid());
create policy profiles_update on public.profiles for update using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

create policy farms_select on public.farms for select using (public.is_farm_member(id) or owner_id = auth.uid() or public.is_admin());
create policy farms_insert on public.farms for insert with check (owner_id = auth.uid());
create policy farms_update on public.farms for update using (public.is_farm_owner(id) or public.is_admin());
create policy farms_delete on public.farms for delete using (public.is_farm_owner(id) or public.is_admin());

create policy members_select on public.farm_members for select using (public.is_farm_member(farm_id) or public.is_admin());
create policy members_insert on public.farm_members for insert with check (public.is_farm_owner(farm_id) or public.is_admin());
create policy members_update on public.farm_members for update using (public.is_farm_owner(farm_id) or public.is_admin());
create policy members_delete on public.farm_members for delete using (public.is_farm_owner(farm_id) or public.is_admin());

create policy groups_select on public.animal_groups for select using (public.is_farm_member(farm_id) or public.is_admin());
create policy groups_write on public.animal_groups for all using (public.is_farm_manager(farm_id) or public.is_admin()) with check (public.is_farm_manager(farm_id) or public.is_admin());

create policy animals_select on public.animals for select using (public.is_farm_member(farm_id) or public.is_admin());
create policy animals_insert on public.animals for insert with check (public.is_farm_manager(farm_id) or public.is_admin());
create policy animals_update on public.animals for update using (public.is_farm_manager(farm_id) or public.is_admin());
create policy animals_delete on public.animals for delete using (public.is_farm_owner(farm_id) or public.is_admin());

create policy devices_select on public.virtual_devices for select using (public.is_farm_member(farm_id) or public.is_admin());

create policy readings_select on public.sensor_readings for select using (
  public.is_admin() or exists (select 1 from public.animals a where a.id = animal_id and public.is_farm_member(a.farm_id)));
create policy baselines_select on public.animal_baselines for select using (
  public.is_admin() or exists (select 1 from public.animals a where a.id = animal_id and public.is_farm_member(a.farm_id)));
create policy predictions_select on public.ml_predictions for select using (
  public.is_admin() or exists (select 1 from public.animals a where a.id = animal_id and public.is_farm_member(a.farm_id)));

create policy models_select on public.model_versions for select using (public.is_admin());

create policy herd_select on public.herd_events for select using (public.is_farm_member(farm_id) or public.is_admin());

create policy alerts_select on public.alerts for select using (public.is_farm_member(farm_id) or public.is_admin());
create policy alerts_update on public.alerts for update using (public.is_farm_member(farm_id) or public.is_admin()) with check (public.is_farm_member(farm_id) or public.is_admin());

create policy conv_own on public.ai_conversations for all using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid());
create policy actions_select on public.ai_actions for select using (user_id = auth.uid() or public.is_admin());

create policy reports_select on public.reports for select using (public.is_farm_member(farm_id) or public.is_admin());

create policy jobs_admin on public.job_runs for select using (public.is_admin());
create policy audit_admin on public.audit_logs for select using (public.is_admin());

-- Realtime for farmer alerts and herd warnings
alter publication supabase_realtime add table public.alerts;
alter publication supabase_realtime add table public.herd_events;
