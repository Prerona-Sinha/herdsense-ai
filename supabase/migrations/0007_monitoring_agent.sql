-- HerdSense AI: autonomous monitoring agent.
-- It runs automatically after every sensor tick (including the background cron job) and:
--   1) detects herd-level outbreaks (many animals of one species unwell at once)
--   2) escalates critical alerts that nobody acknowledged within 5 minutes
--   3) closes watch alerts once the animal has been healthy for 10 minutes
-- Every decision is written to ai_actions. Real-world actions (calling a vet) are only proposed, never executed.
-- Run once in the Supabase SQL Editor.

create table if not exists public.agent_state (
  id integer primary key,
  last_run timestamptz not null
);
alter table public.agent_state enable row level security;

create or replace function public.agent_run() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  s record;
  v_event uuid;
  v_owner uuid;
  v_acts integer := 0;
  v_n integer := 0;
  v_name_en text;
  v_name_hi text;
  v_name_bn text;
  v_en text;
  v_hi text;
  v_bn text;
begin
  insert into public.agent_state (id, last_run) values (1, now() - interval '1 day') on conflict (id) do nothing;
  update public.agent_state set last_run = now() where id = 1 and last_run < now() - interval '20 seconds';
  if not found then return 0; end if;

  -- 1) Herd-level detection: at least 2 animals and at least 30 percent of one species on one farm are unwell.
  for s in
    select a.farm_id, a.species, count(*) as total,
           count(*) filter (where a.status <> 'healthy') as sick,
           array_agg(a.id) filter (where a.status <> 'healthy') as ids
    from public.animals a
    group by a.farm_id, a.species
    having count(*) filter (where a.status <> 'healthy') >= 2
       and count(*) filter (where a.status <> 'healthy')::numeric / count(*) >= 0.3
  loop
    if exists (
      select 1 from public.herd_events h
      where h.farm_id = s.farm_id and h.species = s.species and h.created_at > now() - interval '30 minutes'
    ) then
      continue;
    end if;

    select f.owner_id into v_owner from public.farms f where f.id = s.farm_id;
    v_name_en := case s.species when 'cattle' then 'cattle' when 'buffalo' then 'buffaloes' when 'goat' then 'goats' when 'sheep' then 'sheep' else 'birds' end;
    v_name_hi := case s.species when 'cattle' then 'गायें' when 'buffalo' then 'भैंसें' when 'goat' then 'बकरियां' when 'sheep' then 'भेड़ें' else 'मुर्गियां' end;
    v_name_bn := case s.species when 'cattle' then 'গরু' when 'buffalo' then 'মহিষ' when 'goat' then 'ছাগল' when 'sheep' then 'ভেড়া' else 'মুরগি' end;

    insert into public.herd_events (farm_id, species, window_minutes, affected_count, total_count, affected_animal_ids)
    values (s.farm_id, s.species, 10, s.sick, s.total, s.ids)
    returning id into v_event;

    v_en := format('%s of %s %s are showing signs of illness at the same time. This may be an outbreak or heat stress. Separate the sick animals, give shade and clean water, and call your vet now.', s.sick, s.total, v_name_en);
    v_hi := format('कुल %s %s में से %s एक साथ बीमारी के लक्षण दिखा रहे हैं। यह प्रकोप या गर्मी का तनाव हो सकता है। बीमार पशुओं को अलग करें, छाया और साफ पानी दें, और अभी पशु चिकित्सक को बुलाएं।', s.total, v_name_hi, s.sick);
    v_bn := format('মোট %s টি %s এর মধ্যে %s টি একসাথে অসুস্থতার লক্ষণ দেখাচ্ছে। এটি মহামারি বা গরমের চাপ হতে পারে। অসুস্থ প্রাণীদের আলাদা করুন, ছায়া ও পরিষ্কার জল দিন, এবং এখনই পশু চিকিৎসক ডাকুন।', s.total, v_name_bn, s.sick);

    insert into public.alerts (farm_id, herd_event_id, severity, title, message, message_i18n, recommended_action)
    values (s.farm_id, v_event, 'critical', 'Possible herd outbreak: ' || v_name_en, v_en,
            jsonb_build_object('en', v_en, 'hi', v_hi, 'bn', v_bn),
            'Separate the sick animals, give shade and clean water, and call a vet immediately.');

    insert into public.ai_actions (user_id, action_name, arguments, requires_confirmation, status, result)
    values
      (v_owner, 'flag_herd_event', jsonb_build_object('herd_event_id', v_event, 'species', s.species, 'affected', s.sick, 'total', s.total), false, 'executed',
        jsonb_build_object('summary', 'Created a critical herd alert for the farmer')),
      (v_owner, 'call_vet', jsonb_build_object('herd_event_id', v_event, 'species', s.species, 'reason', 'possible outbreak'), true, 'proposed',
        jsonb_build_object('summary', 'Waiting for the farmer to approve calling the vet'));
    v_acts := v_acts + 2;
  end loop;

  -- 2) Escalation: critical alerts that stayed unacknowledged for 5 minutes.
  with due as (
    select al.id, al.farm_id
    from public.alerts al
    where al.status = 'active' and al.severity = 'critical'
      and al.title not like 'Escalation:%'
      and al.created_at < now() - interval '5 minutes'
      and al.created_at > now() - interval '1 day'
      and not exists (
        select 1 from public.ai_actions x
        where x.action_name = 'escalate_alert' and x.arguments ->> 'alert_id' = al.id::text
      )
  ), new_alerts as (
    insert into public.alerts (farm_id, severity, title, message, message_i18n, recommended_action)
    select q.farm_id, 'critical', 'Escalation: critical alert not acknowledged',
           'A critical alert has been waiting for more than 5 minutes. Please check your animals now and call your vet.',
           jsonb_build_object(
             'en', 'A critical alert has been waiting for more than 5 minutes. Please check your animals now and call your vet.',
             'hi', 'एक गंभीर चेतावनी 5 मिनट से अधिक समय से लंबित है। कृपया अभी अपने पशुओं को देखें और पशु चिकित्सक को फोन करें।',
             'bn', 'একটি গুরুতর সতর্কতা ৫ মিনিটের বেশি সময় ধরে অপেক্ষা করছে। অনুগ্রহ করে এখনই আপনার পশুদের দেখুন এবং পশু চিকিৎসককে ফোন করুন।'),
           'Open the alerts menu, mark the alerts as seen, and call your vet from the emergency menu.'
    from (select distinct d.farm_id from due d) q
    returning id
  )
  insert into public.ai_actions (user_id, action_name, arguments, requires_confirmation, status, result)
  select f.owner_id, 'escalate_alert', jsonb_build_object('alert_id', d.id), false, 'executed',
         jsonb_build_object('summary', 'Alert unacknowledged for 5 minutes, sent a stronger reminder')
  from due d join public.farms f on f.id = d.farm_id
  union all
  select f.owner_id, 'call_vet', jsonb_build_object('farm_id', x.farm_id, 'reason', 'critical alert not acknowledged'), true, 'proposed',
         jsonb_build_object('summary', 'Waiting for the farmer to approve calling the vet')
  from (select distinct d.farm_id from due d) x join public.farms f on f.id = x.farm_id;
  get diagnostics v_n = row_count;
  v_acts := v_acts + v_n;

  -- 3) Housekeeping: close watch alerts after the animal has been healthy and the alert is 10 minutes old.
  with closed as (
    update public.alerts al set status = 'resolved', resolved_at = now()
    where al.status = 'active' and al.severity = 'watch' and al.animal_id is not null
      and al.created_at < now() - interval '10 minutes'
      and exists (select 1 from public.animals an where an.id = al.animal_id and an.status = 'healthy')
    returning al.id, al.farm_id, al.animal_id
  )
  insert into public.ai_actions (user_id, action_name, arguments, requires_confirmation, status, result)
  select f.owner_id, 'auto_resolve_alert', jsonb_build_object('alert_id', c.id, 'animal_id', c.animal_id), false, 'executed',
         jsonb_build_object('summary', 'Animal has been back to normal, alert closed')
  from closed c join public.farms f on f.id = c.farm_id;
  get diagnostics v_n = row_count;
  v_acts := v_acts + v_n;

  return v_acts;
end $$;

-- Make every existing caller of simulate_tick (apps and the cron job) also run the agent.
do $$
begin
  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'simulate_tick_core'
  ) then
    alter function public.simulate_tick() rename to simulate_tick_core;
  end if;
end $$;

revoke all on function public.simulate_tick_core() from public, anon, authenticated;

create or replace function public.simulate_tick() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
begin
  n := public.simulate_tick_core();
  begin
    perform public.agent_run();
  exception when others then
    null;
  end;
  return n;
end $$;

revoke all on function public.simulate_tick() from public, anon, authenticated;
grant execute on function public.simulate_tick() to authenticated;
revoke all on function public.agent_run() from public, anon, authenticated;

-- Demo: make about 40 percent of one species (at least 3 animals) unwell at once, to show the outbreak detection.
create or replace function public.demo_inject_outbreak(p_species text default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_farm uuid;
  v_species text;
  v_total integer;
  v_n integer;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if public.is_admin() then
    select a.farm_id, a.species, count(*) into v_farm, v_species, v_total
    from public.animals a
    where (p_species is null or a.species = p_species)
    group by a.farm_id, a.species
    having count(*) >= 3
    order by random() limit 1;
  else
    select a.farm_id, a.species, count(*) into v_farm, v_species, v_total
    from public.animals a
    where public.is_farm_member(a.farm_id) and (p_species is null or a.species = p_species)
    group by a.farm_id, a.species
    having count(*) >= 3
    order by count(*) desc limit 1;
  end if;
  if v_farm is null then return 0; end if;

  v_n := greatest(3, ceil(v_total * 0.4)::integer);
  update public.virtual_devices
    set scenario = 'individual_anomaly', scenario_until = now() + interval '4 minutes', last_seen_at = null
    where animal_id in (select an.id from public.animals an where an.farm_id = v_farm and an.species = v_species order by random() limit v_n);
  perform public.simulate_tick();
  return v_n;
end $$;

revoke all on function public.demo_inject_outbreak(text) from public, anon, authenticated;
grant execute on function public.demo_inject_outbreak(text) to authenticated;

-- Admin view of what the agent did.
create or replace function public.admin_agent_log() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return jsonb_build_object(
    'actions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', x.id, 'action', x.action_name, 'status', x.status, 'needs_confirmation', x.requires_confirmation,
        'args', x.arguments, 'result', x.result, 'created_at', x.created_at, 'phone', x.phone
      ) order by x.created_at desc)
      from (
        select aa.id, aa.action_name, aa.status, aa.requires_confirmation, aa.arguments, aa.result, aa.created_at, p.phone
        from public.ai_actions aa join public.profiles p on p.id = aa.user_id
        order by aa.created_at desc limit 60
      ) x
    ), '[]'::jsonb),
    'herd_events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', y.id, 'species', y.species, 'affected', y.affected_count, 'total', y.total_count, 'created_at', y.created_at, 'phone', y.phone
      ) order by y.created_at desc)
      from (
        select h.id, h.species, h.affected_count, h.total_count, h.created_at, p.phone
        from public.herd_events h
        join public.farms f on f.id = h.farm_id
        join public.profiles p on p.id = f.owner_id
        order by h.created_at desc limit 20
      ) y
    ), '[]'::jsonb),
    'actions_24h', (select count(*) from public.ai_actions where created_at > now() - interval '24 hours'),
    'pending_approvals', (select count(*) from public.ai_actions where status = 'proposed' and requires_confirmation)
  );
end $$;

revoke all on function public.admin_agent_log() from public, anon, authenticated;
grant execute on function public.admin_agent_log() to authenticated;
