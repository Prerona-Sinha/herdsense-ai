-- HerdSense AI Phase 4a: virtual sensors for farmer-registered animals, rule-based health scoring,
-- alerts and farmer helper functions. Run this once in the Supabase SQL Editor.

alter table public.virtual_devices add column if not exists scenario_until timestamptz;

-- Every new animal gets a simulated device automatically.
create or replace function public.create_virtual_device() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.virtual_devices (device_code, animal_id, farm_id, source, status, interval_seconds, scenario)
  values ('VD-' || upper(substr(replace(new.id::text, '-', ''), 1, 10)), new.id, new.farm_id, 'simulated', 'active', 30, 'normal')
  on conflict do nothing;
  return new;
end $$;

drop trigger if exists trg_animals_virtual_device on public.animals;
create trigger trg_animals_virtual_device after insert on public.animals
  for each row execute function public.create_virtual_device();

-- Backfill devices for animals that already exist.
insert into public.virtual_devices (device_code, animal_id, farm_id, source, status, interval_seconds, scenario)
select 'VD-' || upper(substr(replace(a.id::text, '-', ''), 1, 10)), a.id, a.farm_id, 'simulated', 'active', 30, 'normal'
from public.animals a
where not exists (select 1 from public.virtual_devices d where d.animal_id = a.id)
on conflict do nothing;

-- Normal values per species (synthetic demo data).
create or replace function public.species_baseline(p_species text)
returns table (b_temp numeric, b_sd numeric, b_hr numeric, b_act numeric, b_feed numeric, b_rest numeric, b_amb numeric, b_hum numeric, b_air numeric)
language sql immutable set search_path = '' as $$
  select v.b_temp, v.b_sd, v.b_hr, v.b_act, v.b_feed, v.b_rest, v.b_amb, v.b_hum, v.b_air
  from (values
    ('cattle'::text, 38.6::numeric, 0.25::numeric, 62::numeric, 55::numeric, 18::numeric, 30::numeric, 29::numeric, 65::numeric, 6::numeric),
    ('buffalo', 38.3, 0.25, 55, 45, 16, 32, 29, 65, 6),
    ('goat', 39.3, 0.25, 80, 60, 20, 28, 29, 65, 5),
    ('sheep', 39.0, 0.25, 75, 55, 20, 28, 29, 65, 5),
    ('poultry', 41.5, 0.30, 300, 65, 22, 25, 29, 65, 12)
  ) as v(species, b_temp, b_sd, b_hr, b_act, b_feed, b_rest, b_amb, b_hum, b_air)
  where v.species = p_species
$$;

-- One simulation step for every active simulated device (skips devices updated in the last 20 seconds).
create or replace function public.simulate_tick() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  d record;
  b record;
  v_scen text;
  v_temp numeric; v_hr numeric; v_act numeric; v_feed numeric; v_rest numeric;
  v_amb numeric; v_hum numeric; v_air numeric;
  v_tz numeric; v_ad numeric; v_fd numeric; v_risk numeric;
  v_anom boolean; v_sev text; v_rid bigint; v_count integer := 0;
  v_title text; v_en text; v_hi text; v_bn text;
  v_name_en text; v_name_hi text; v_name_bn text;
begin
  for d in
    select vd.id, vd.animal_id, vd.farm_id, vd.scenario, vd.scenario_until, a.species, a.status as a_status
    from public.virtual_devices vd
    join public.animals a on a.id = vd.animal_id
    where vd.source = 'simulated' and vd.status = 'active'
      and (vd.last_seen_at is null or vd.last_seen_at < now() - interval '20 seconds')
    for update of vd skip locked
  loop
    select * into b from public.species_baseline(d.species);
    if not found then continue; end if;

    v_scen := d.scenario;
    if v_scen <> 'normal' and d.scenario_until is not null and d.scenario_until < now() then
      v_scen := 'normal';
      update public.virtual_devices set scenario = 'normal', scenario_until = null where id = d.id;
    end if;
    if v_scen = 'normal' and random() < 0.004 then
      v_scen := 'individual_anomaly';
      update public.virtual_devices set scenario = v_scen, scenario_until = now() + interval '3 minutes' where id = d.id;
    end if;

    if v_scen = 'normal' then
      v_temp := b.b_temp + (random() + random() + random() - 1.5) * 2 * b.b_sd;
      v_hr := b.b_hr * (1 + (random() + random() + random() - 1.5) * 2 * 0.04);
      v_act := b.b_act + (random() + random() + random() - 1.5) * 2 * 5;
      v_feed := b.b_feed + (random() + random() + random() - 1.5) * 2 * 2;
      v_rest := b.b_rest + (random() + random() + random() - 1.5) * 2 * 2;
      v_air := b.b_air + (random() + random() + random() - 1.5) * 2;
    else
      v_temp := b.b_temp + 1.6 + random() * 0.5;
      v_hr := b.b_hr * 1.25;
      v_act := b.b_act * (0.4 + random() * 0.1);
      v_feed := b.b_feed * (0.3 + random() * 0.1);
      v_rest := b.b_rest * 1.8;
      v_air := b.b_air + case when d.species = 'poultry' then 25 else 0 end;
    end if;
    v_amb := b.b_amb + (random() + random() + random() - 1.5) * 2 * 1.5;
    v_hum := greatest(0, least(100, b.b_hum + (random() + random() + random() - 1.5) * 2 * 4));
    v_act := greatest(0, v_act);
    v_feed := greatest(0, v_feed);
    v_rest := greatest(0, v_rest);
    v_air := greatest(0, v_air);

    v_tz := (v_temp - b.b_temp) / b.b_sd;
    v_ad := (b.b_act - v_act) / b.b_act;
    v_fd := (b.b_feed - v_feed) / b.b_feed;
    v_risk := least(100, 10 * greatest(v_tz, 0) + 50 * greatest(v_ad, 0) + 30 * greatest(v_fd, 0) + 2 * greatest(v_air - 20, 0));
    v_anom := v_risk >= 60;

    insert into public.sensor_readings
      (animal_id, device_id, recorded_at, body_temp_c, heart_rate_bpm, activity_index, feeding_minutes, resting_minutes,
       ambient_temp_c, humidity_pct, air_quality_ppm, scenario_label, is_synthetic, processed_at)
    values
      (d.animal_id, d.id, now(), round(v_temp, 2), round(v_hr, 0), round(v_act, 1), round(v_feed, 1), round(v_rest, 1),
       round(v_amb, 1), round(v_hum, 1), round(v_air, 1), v_scen, true, now())
    returning id into v_rid;

    insert into public.ml_predictions (reading_id, animal_id, model_version_id, anomaly_score, risk_score, is_anomaly, explanation)
    values (v_rid, d.animal_id, null, round(v_risk / 100, 3), round(v_risk, 1), v_anom,
      jsonb_build_array(
        jsonb_build_object('feature', 'body_temp_c', 'value', round(v_temp, 2), 'normal', b.b_temp, 'z', round(v_tz, 2)),
        jsonb_build_object('feature', 'activity_index', 'value', round(v_act, 1), 'normal', b.b_act),
        jsonb_build_object('feature', 'feeding_minutes', 'value', round(v_feed, 1), 'normal', b.b_feed)));

    if v_anom then
      v_sev := case when v_risk >= 85 then 'critical' else 'watch' end;
      update public.animals set status = v_sev where id = d.animal_id and status is distinct from v_sev;

      if not exists (select 1 from public.alerts where animal_id = d.animal_id and created_at > now() - interval '10 minutes') then
        v_name_en := case d.species when 'cattle' then 'Cow' when 'buffalo' then 'Buffalo' when 'goat' then 'Goat' when 'sheep' then 'Sheep' else 'Hen' end;
        v_name_hi := case d.species when 'cattle' then 'गाय' when 'buffalo' then 'भैंस' when 'goat' then 'बकरी' when 'sheep' then 'भेड़' else 'मुर्गी' end;
        v_name_bn := case d.species when 'cattle' then 'গরু' when 'buffalo' then 'মহিষ' when 'goat' then 'ছাগল' when 'sheep' then 'ভেড়া' else 'মুরগি' end;

        if d.species = 'poultry' and v_air > 20 then
          v_title := 'Poultry air quality and health warning';
          v_en := format('%s: air quality is poor (%s ppm) and the birds may be stressed. Open the vents, remove wet litter, and call a vet if birds cough or breathe hard.', v_name_en, round(v_air, 0));
          v_hi := format('%s: हवा की गुणवत्ता खराब है (%s पीपीएम) और पक्षियों को तनाव हो सकता है। खिड़कियां खोलें, गीला बिछावन हटाएं, और खांसी या तेज़ सांस दिखे तो पशु चिकित्सक को बुलाएं।', v_name_hi, round(v_air, 0));
          v_bn := format('%s: বাতাসের মান খারাপ (%s পিপিএম), পাখিরা চাপে থাকতে পারে। জানালা খুলুন, ভেজা বিছালি সরান, কাশি বা জোরে শ্বাস দেখলে পশু চিকিৎসক ডাকুন।', v_name_bn, round(v_air, 0));
        else
          v_title := 'Possible fever or illness: ' || v_name_en;
          v_en := format('%s: body temperature is %s degrees, normal is about %s. Keep the animals in shade with clean water and call a vet if they do not improve.', v_name_en, round(v_temp, 1), round(b.b_temp, 1));
          v_hi := format('%s: शरीर का तापमान %s डिग्री है, सामान्य लगभग %s होता है। पशुओं को छाया और साफ पानी दें, और सुधार न हो तो पशु चिकित्सक को बुलाएं।', v_name_hi, round(v_temp, 1), round(b.b_temp, 1));
          v_bn := format('%s: শরীরের তাপমাত্রা %s ডিগ্রি, স্বাভাবিক প্রায় %s। পশুদের ছায়া ও পরিষ্কার জল দিন, ভালো না হলে পশু চিকিৎসক ডাকুন।', v_name_bn, round(v_temp, 1), round(b.b_temp, 1));
        end if;

        insert into public.alerts (farm_id, animal_id, severity, title, message, message_i18n, recommended_action)
        values (d.farm_id, d.animal_id, v_sev, v_title, v_en,
                jsonb_build_object('en', v_en, 'hi', v_hi, 'bn', v_bn),
                'Keep the affected animals apart, give shade and clean water, and call a vet if there is no improvement.');
      end if;
    elsif d.a_status <> 'healthy' then
      if not exists (
        select 1 from (
          select p.is_anomaly from public.ml_predictions p where p.animal_id = d.animal_id order by p.reading_id desc limit 3
        ) x where x.is_anomaly
      ) then
        update public.animals set status = 'healthy' where id = d.animal_id;
      end if;
    end if;

    update public.virtual_devices set last_seen_at = now() where id = d.id;
    v_count := v_count + 1;
  end loop;

  if random() < 0.02 then
    delete from public.sensor_readings where recorded_at < now() - interval '2 days';
  end if;

  return v_count;
end $$;

-- Demo helper: puts one of the caller's animals into a fever-like episode for 4 minutes.
create or replace function public.demo_inject_anomaly(p_species text default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  select vd.id into v_id
  from public.virtual_devices vd
  join public.animals a on a.id = vd.animal_id
  where (public.is_farm_member(vd.farm_id) or public.is_admin())
    and (p_species is null or a.species = p_species)
  order by random() limit 1;
  if v_id is null then return 0; end if;
  update public.virtual_devices
    set scenario = 'individual_anomaly', scenario_until = now() + interval '4 minutes', last_seen_at = null
    where id = v_id;
  perform public.simulate_tick();
  return 1;
end $$;

-- Farm report numbers for the last p_hours hours (row level security applies to the caller).
create or replace function public.farm_report_data(p_hours integer default 24) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'species', coalesce((
      select jsonb_agg(jsonb_build_object('species', s.species, 'total', s.total, 'watch', s.watch, 'critical', s.critical, 'avg_temp', s.avg_temp) order by s.species)
      from (
        select a.species,
               coalesce(sum(a.flock_size), 0)::int as total,
               coalesce(sum(a.flock_size) filter (where a.status = 'watch'), 0)::int as watch,
               coalesce(sum(a.flock_size) filter (where a.status = 'critical'), 0)::int as critical,
               (select round(avg(r.body_temp_c)::numeric, 1)
                  from public.sensor_readings r
                  join public.animals a2 on a2.id = r.animal_id
                 where a2.species = a.species and r.recorded_at > now() - make_interval(hours => p_hours)) as avg_temp
        from public.animals a
        group by a.species
      ) s
    ), '[]'::jsonb),
    'alerts_critical', (select count(*) from public.alerts where severity = 'critical' and created_at > now() - make_interval(hours => p_hours))::int,
    'alerts_watch', (select count(*) from public.alerts where severity = 'watch' and created_at > now() - make_interval(hours => p_hours))::int,
    'readings', (select count(*) from public.sensor_readings where recorded_at > now() - make_interval(hours => p_hours))::int
  )
$$;

-- Members of the farms the caller belongs to (phone numbers are visible to members only through this function).
create or replace function public.list_farm_members()
returns table (member_id uuid, phone text, member_role text, farm_name text, is_me boolean)
language sql stable security definer set search_path = '' as $$
  select m.user_id, p.phone, m.member_role, f.name, (m.user_id = auth.uid())
  from public.farm_members m
  join public.farms f on f.id = m.farm_id
  join public.profiles p on p.id = m.user_id
  where m.farm_id in (select fm.farm_id from public.farm_members fm where fm.user_id = auth.uid())
  order by f.name, m.created_at
$$;

-- Owner adds an existing account (by phone) to their farm as a worker.
create or replace function public.add_farm_member(p_phone text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_farm uuid;
  v_user uuid;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  select fm.farm_id into v_farm from public.farm_members fm
    where fm.user_id = auth.uid() and fm.member_role = 'owner' order by fm.created_at limit 1;
  if v_farm is null then return 'not_owner'; end if;
  select p.id into v_user from public.profiles p
    where regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g') = v_phone limit 1;
  if v_user is null then return 'not_found'; end if;
  if exists (select 1 from public.farm_members fm where fm.farm_id = v_farm and fm.user_id = v_user) then return 'already'; end if;
  insert into public.farm_members (farm_id, user_id, member_role) values (v_farm, v_user, 'worker');
  return 'ok';
end $$;

-- Emergency vet button: records a critical alert that the farmer and the admin can see.
create or replace function public.request_emergency_help() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_farm uuid;
begin
  select fm.farm_id into v_farm from public.farm_members fm where fm.user_id = auth.uid() order by fm.created_at limit 1;
  if v_farm is null then
    insert into public.farms (owner_id, name) values (auth.uid(), 'My Farm') returning id into v_farm;
  end if;
  insert into public.alerts (farm_id, severity, title, message, message_i18n, recommended_action)
  values (v_farm, 'critical', 'Emergency help requested', 'The farmer pressed the emergency vet option.',
    jsonb_build_object(
      'en', 'Emergency help was requested. Please call your vet now.',
      'hi', 'आपातकालीन मदद मांगी गई है। कृपया अभी अपने पशु चिकित्सक को फोन करें।',
      'bn', 'জরুরি সাহায্য চাওয়া হয়েছে। অনুগ্রহ করে এখনই আপনার পশু চিকিৎসককে ফোন করুন।'),
    'Call a vet immediately.');
end $$;

-- Permissions: only signed-in users may call the farmer functions.
revoke all on function public.create_virtual_device() from public, anon, authenticated;
revoke all on function public.species_baseline(text) from public, anon, authenticated;
revoke all on function public.simulate_tick() from public, anon, authenticated;
revoke all on function public.demo_inject_anomaly(text) from public, anon, authenticated;
revoke all on function public.farm_report_data(integer) from public, anon, authenticated;
revoke all on function public.list_farm_members() from public, anon, authenticated;
revoke all on function public.add_farm_member(text) from public, anon, authenticated;
revoke all on function public.request_emergency_help() from public, anon, authenticated;

grant execute on function public.simulate_tick() to authenticated;
grant execute on function public.demo_inject_anomaly(text) to authenticated;
grant execute on function public.farm_report_data(integer) to authenticated;
grant execute on function public.list_farm_members() to authenticated;
grant execute on function public.add_farm_member(text) to authenticated;
grant execute on function public.request_emergency_help() to authenticated;
