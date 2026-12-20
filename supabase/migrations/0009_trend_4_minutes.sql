-- HerdSense AI: the Dashboard risk trend now uses 4-minute steps instead of hourly steps.
-- Run once in the Supabase SQL Editor.

create or replace function public.admin_dashboard_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v jsonb;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;

  select jsonb_build_object(
    'farmers', (select count(*) from public.profiles where role = 'farmer'),
    'total_animals', (select count(*) from public.animals),
    'devices', (select count(*) from public.virtual_devices),
    'healthy', (select count(*) from public.animals where status = 'healthy'),
    'watch', (select count(*) from public.animals where status = 'watch'),
    'critical', (select count(*) from public.animals where status = 'critical'),
    'active_alerts', (select count(*) from public.alerts where status = 'active'),
    'critical_alerts', (select count(*) from public.alerts where status = 'active' and severity = 'critical'),
    'readings_24h', (select count(*) from public.sensor_readings where recorded_at > now() - interval '24 hours'),
    'predictions_24h', (select count(*) from public.ml_predictions where created_at > now() - interval '24 hours'),
    'anomalies_24h', (select count(*) from public.ml_predictions where created_at > now() - interval '24 hours' and is_anomaly),
    'trend', coalesce((
      select jsonb_agg(jsonb_build_object('hour', t.h, 'avg_risk', t.r) order by t.h)
      from (
        select to_timestamp(floor(extract(epoch from created_at) / 240) * 240) as h, round(avg(risk_score), 1) as r
        from public.ml_predictions
        where created_at > now() - interval '24 hours'
        group by 1
      ) t
    ), '[]'::jsonb),
    'species', coalesce((
      select jsonb_agg(jsonb_build_object(
        'species', s.species, 'total', s.total, 'healthy', s.healthy, 'watch', s.watch, 'critical', s.critical, 'avg_risk', s.avg_risk
      ) order by s.species)
      from (
        select a.species,
               count(*) as total,
               count(*) filter (where a.status = 'healthy') as healthy,
               count(*) filter (where a.status = 'watch') as watch,
               count(*) filter (where a.status = 'critical') as critical,
               coalesce((
                 select round(avg(mp.risk_score), 1)
                 from public.ml_predictions mp
                 join public.animals a2 on a2.id = mp.animal_id
                 where a2.species = a.species and mp.created_at > now() - interval '1 hour'
               ), 0) as avg_risk
        from public.animals a
        group by a.species
      ) s
    ), '[]'::jsonb),
    'by_farmer', coalesce((
      select jsonb_agg(jsonb_build_object(
        'phone', x.phone, 'name', x.full_name, 'farm', x.farm, 'animals', x.animals,
        'watch', x.watch, 'critical', x.critical, 'active_alerts', x.active_alerts
      ) order by x.animals desc)
      from (
        select p.phone, p.full_name, f.name as farm,
               count(a.id) as animals,
               count(a.id) filter (where a.status = 'watch') as watch,
               count(a.id) filter (where a.status = 'critical') as critical,
               (select count(*) from public.alerts al where al.farm_id = f.id and al.status = 'active') as active_alerts
        from public.farms f
        join public.profiles p on p.id = f.owner_id
        left join public.animals a on a.farm_id = f.id
        group by f.id, p.phone, p.full_name, f.name
      ) x
    ), '[]'::jsonb),
    'recent_alerts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'severity', r.severity, 'title', r.title, 'message', r.message,
        'created_at', r.created_at, 'phone', r.phone, 'tag_id', r.tag_id
      ) order by r.created_at desc)
      from (
        select al.id, al.severity, al.title, al.message, al.created_at, p.phone, an.tag_id
        from public.alerts al
        join public.farms f on f.id = al.farm_id
        join public.profiles p on p.id = f.owner_id
        left join public.animals an on an.id = al.animal_id
        where al.status = 'active'
        order by al.created_at desc
        limit 6
      ) r
    ), '[]'::jsonb)
  ) into v;

  return v;
end $$;

revoke all on function public.admin_dashboard_data() from public, anon, authenticated;
grant execute on function public.admin_dashboard_data() to authenticated;
