import { supabase } from '../lib/supabase.js'

function client() {
  if (!supabase) throw new Error('Supabase is not configured')
  return supabase
}

// What the monitoring agent did for this farmer, and what it is waiting for the farmer to approve.
export async function agentFeed() {
  const { data, error } = await client().rpc('farmer_agent_feed')
  if (error) throw error
  return data || { proposals: [], updates: [] }
}

export async function agentRespond(ids, approve) {
  const { data, error } = await client().rpc('agent_respond', { p_ids: ids, p_approve: approve })
  if (error) throw error
  return data
}
