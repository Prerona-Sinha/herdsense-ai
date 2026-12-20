-- HerdSense AI Phase 1: core schema. All simulated data is flagged is_synthetic / source.
create extension if not exists pgcrypto;

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text unique,
  full_name text,
  preferred_language text not null default 'en' check (preferred_language in ('bn','hi','en')),
  role text not null default 'farmer' check (role in ('farmer','vet','admin')),
  village text, district text, state text,
  onboarding_completed boolean not null default false,
  onboarding_state jsonb not null default '{}'::jsonb,
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

create table public.farms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  name text not null check (char_length(name) between 1 and 120),
  village text, district text, state text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_farms_owner on public.farms(owner_id);
create trigger trg_farms_updated before update on public.farms for each row execute function public.set_updated_at();

create table public.farm_members (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null default 'worker' check (member_role in ('owner','manager','worker','vet')),
  created_at timestamptz not null default now(),
  unique (farm_id, user_id)
);
create index idx_farm_members_user on public.farm_members(user_id);

create table public.animal_groups (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  species text not null check (species in ('cattle','buffalo','goat','sheep','poultry')),
  name text not null,
  created_at timestamptz not null default now(),
  unique (farm_id, name)
);
create index idx_groups_farm on public.animal_groups(farm_id);

create table public.animals (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  group_id uuid references public.animal_groups(id) on delete set null,
  tag_id text not null,
  name text,
  species text not null check (species in ('cattle','buffalo','goat','sheep','poultry')),
  tracking_mode text not null default 'individual' check (tracking_mode in ('individual','flock')),
  flock_size integer not null default 1 check (flock_size >= 1),
  age_months numeric check (age_months is null or age_months >= 0),
  weight_kg numeric check (weight_kg is null or weight_kg > 0),
  status text not null default 'healthy' check (status in ('healthy','watch','critical')),
  registered_via text not null default 'ai' check (registered_via in ('ai','manual','import')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (farm_id, tag_id)
);
create index idx_animals_farm_species on public.animals(farm_id, species);
create index idx_animals_group on public.animals(group_id);
create trigger trg_animals_updated before update on public.animals for each row execute function public.set_updated_at();

create table public.virtual_devices (
  id uuid primary key default gen_random_uuid(),
  device_code text not null unique,
  animal_id uuid not null unique references public.animals(id) on delete cascade,
  farm_id uuid not null references public.farms(id) on delete cascade,
  source text not null default 'simulated' check (source in ('simulated','real')),
  status text not null default 'active' check (status in ('active','paused','stopped','error')),
  interval_seconds integer not null default 60 check (interval_seconds between 5 and 3600),
  scenario text not null default 'normal' check (scenario in ('normal','individual_anomaly','group_anomaly')),
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);
create index idx_devices_farm on public.virtual_devices(farm_id);

create table public.sensor_readings (
  id bigint generated always as identity primary key,
  animal_id uuid not null references public.animals(id) on delete cascade,
  device_id uuid not null references public.virtual_devices(id) on delete cascade,
  recorded_at timestamptz not null,
  body_temp_c numeric not null,
  heart_rate_bpm numeric,
  activity_index numeric not null,
  feeding_minutes numeric not null,
  resting_minutes numeric not null,
  ambient_temp_c numeric not null,
  humidity_pct numeric not null check (humidity_pct between 0 and 100),
  air_quality_ppm numeric,
  scenario_label text not null default 'normal',
  is_synthetic boolean not null default true,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (device_id, recorded_at)
);
create index idx_readings_animal_time on public.sensor_readings(animal_id, recorded_at desc);
create index idx_readings_unprocessed on public.sensor_readings(created_at) where processed_at is null;

create table public.animal_baselines (
  animal_id uuid not null references public.animals(id) on delete cascade,
  metric text not null,
  mean_value numeric not null,
  std_value numeric not null check (std_value >= 0),
  sample_count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (animal_id, metric)
);

create table public.model_versions (
  id uuid primary key default gen_random_uuid(),
  species text not null check (species in ('cattle','buffalo','goat','sheep','poultry')),
  version text not null,
  artifact_path text,
  training_samples integer not null default 0,
  metrics jsonb not null default '{}'::jsonb,
  is_active boolean not null default false,
  trained_on_synthetic boolean not null default true,
  trained_at timestamptz not null default now(),
  unique (species, version)
);
create unique index uq_model_active_per_species on public.model_versions(species) where is_active;

create table public.ml_predictions (
  id uuid primary key default gen_random_uuid(),
  reading_id bigint not null references public.sensor_readings(id) on delete cascade,
  animal_id uuid not null references public.animals(id) on delete cascade,
  model_version_id uuid references public.model_versions(id) on delete set null,
  anomaly_score numeric not null,
  risk_score numeric not null check (risk_score between 0 and 100),
  is_anomaly boolean not null,
  explanation jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique (reading_id, model_version_id)
);
create index idx_predictions_animal_time on public.ml_predictions(animal_id, created_at desc);

create table public.herd_events (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  group_id uuid references public.animal_groups(id) on delete set null,
  species text not null,
  window_minutes integer not null,
  affected_count integer not null,
  total_count integer not null,
  affected_animal_ids uuid[] not null default '{}',
  status text not null default 'open' check (status in ('open','acknowledged','resolved')),
  created_at timestamptz not null default now()
);
create index idx_herd_events_farm on public.herd_events(farm_id, created_at desc);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  animal_id uuid references public.animals(id) on delete cascade,
  herd_event_id uuid references public.herd_events(id) on delete set null,
  prediction_id uuid references public.ml_predictions(id) on delete set null,
  severity text not null check (severity in ('info','watch','critical')),
  title text not null,
  message text not null,
  message_i18n jsonb not null default '{}'::jsonb,
  recommended_action text not null,
  status text not null default 'active' check (status in ('active','acknowledged','resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index idx_alerts_farm_status on public.alerts(farm_id, status, created_at desc);

create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  farm_id uuid references public.farms(id) on delete set null,
  language text not null default 'en' check (language in ('bn','hi','en')),
  channel text not null default 'dialpad' check (channel in ('dialpad','voice','text')),
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_conv_user on public.ai_conversations(user_id, created_at desc);

create table public.ai_actions (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.ai_conversations(id) on delete set null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  action_name text not null,
  arguments jsonb not null default '{}'::jsonb,
  requires_confirmation boolean not null default false,
  status text not null default 'proposed' check (status in ('proposed','confirmed','executed','rejected','failed')),
  result jsonb,
  created_at timestamptz not null default now()
);
create index idx_actions_user on public.ai_actions(user_id, created_at desc);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  language text not null default 'en' check (language in ('bn','hi','en')),
  period_start timestamptz not null,
  period_end timestamptz not null,
  content jsonb not null,
  summary_text text not null,
  created_at timestamptz not null default now()
);
create index idx_reports_farm on public.reports(farm_id, created_at desc);

create table public.job_runs (
  id uuid primary key default gen_random_uuid(),
  job_name text not null,
  idempotency_key text,
  status text not null default 'running' check (status in ('running','succeeded','failed','retrying')),
  attempts integer not null default 1,
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (job_name, idempotency_key)
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity text,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index idx_audit_actor on public.audit_logs(actor_id, created_at desc);

-- New auth user -> profile row (phone from Supabase Auth)
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, phone) values (new.id, new.phone) on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Farm creator automatically becomes owner member
create or replace function public.add_owner_member() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.farm_members (farm_id, user_id, member_role) values (new.id, new.owner_id, 'owner') on conflict do nothing;
  return new;
end $$;
create trigger trg_farm_owner_member after insert on public.farms for each row execute function public.add_owner_member();
