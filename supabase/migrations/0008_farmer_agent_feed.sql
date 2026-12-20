-- HerdSense AI: lets a farmer see what the monitoring agent did and approve or decline its proposals.
-- Run once in the Supabase SQL Editor.

create or replace function public.farmer_agent_feed() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'proposals', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'action', x.action_name, 'created_at', x.created_at) order by x.created_at desc)
      from (
        select aa.id, aa.action_name, aa.created_at
        from public.ai_actions aa
        where aa.user_id = auth.uid() and aa.status = 'proposed' and aa.requires_confirmation
          and aa.created_at > now() - interval '1 day'
        order by aa.created_at desc limit 20
      ) x
    ), '[]'::jsonb),
    'updates', coalesce((
      select jsonb_agg(jsonb_build_object('id', y.id, 'action', y.action_name, 'created_at', y.created_at) order by y.created_at desc)
      from (
        select aa.id, aa.action_name, aa.created_at
        from public.ai_actions aa
        where aa.user_id = auth.uid() and aa.status = 'executed'
          and aa.created_at > now() - interval '1 day'
        order by aa.created_at desc limit 6
      ) y
    ), '[]'::jsonb)
  )
$$;

create or replace function public.agent_respond(p_ids uuid[], p_approve boolean) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update public.ai_actions
    set status = case when p_approve then 'confirmed' else 'rejected' end,
        result = coalesce(result, '{}'::jsonb) || jsonb_build_object(
          'summary', case when p_approve then 'Farmer approved. The call is made from the farmer''s own phone.' else 'Farmer declined.' end,
          'responded_at', now())
    where id = any(p_ids) and user_id = auth.uid() and status = 'proposed' and requires_confirmation;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.farmer_agent_feed() from public, anon, authenticated;
revoke all on function public.agent_respond(uuid[], boolean) from public, anon, authenticated;
grant execute on function public.farmer_agent_feed() to authenticated;
grant execute on function public.agent_respond(uuid[], boolean) to authenticated;
