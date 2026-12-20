import { supabase } from '../lib/supabase.js'

function client() {
  if (!supabase) throw new Error('Supabase is not configured')
  return supabase
}

export async function getFarmIds(userId) {
  const { data, error } = await client().from('farm_members').select('farm_id').eq('user_id', userId)
  if (error) throw error
  return (data || []).map((r) => r.farm_id)
}

export async function listAnimals(userId) {
  const farmIds = await getFarmIds(userId)
  if (farmIds.length === 0) return []
  const { data, error } = await client()
    .from('animals')
    .select('id,farm_id,tag_id,species,flock_size,status,created_at')
    .in('farm_id', farmIds)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

export async function latestTemps(animalIds) {
  if (animalIds.length === 0) return {}
  const { data, error } = await client()
    .from('sensor_readings')
    .select('animal_id,body_temp_c,recorded_at')
    .in('animal_id', animalIds)
    .order('recorded_at', { ascending: false })
    .limit(animalIds.length * 2 + 10)
  if (error) throw error
  const out = {}
  for (const r of data || []) {
    if (!(r.animal_id in out)) out[r.animal_id] = Number(r.body_temp_c)
  }
  return out
}

// Advances the virtual sensors one step (safe to call often; devices are throttled in SQL).
export async function runTick() {
  const { error } = await client().rpc('simulate_tick')
  if (error) console.warn('Sensor tick failed', error.message)
}

export async function demoInject() {
  const { data, error } = await client().rpc('demo_inject_anomaly', { p_species: null })
  if (error) throw error
  return data || 0
}

export async function listActiveAlerts(farmIds) {
  if (farmIds.length === 0) return []
  const { data, error } = await client()
    .from('alerts')
    .select('id,severity,title,message,message_i18n,recommended_action,status,created_at')
    .in('farm_id', farmIds)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(5)
  if (error) throw error
  return data || []
}

export async function ackAlerts(ids) {
  if (ids.length === 0) return
  const { error } = await client().from('alerts').update({ status: 'acknowledged' }).in('id', ids)
  if (error) throw error
}

export async function reportData(hours = 24) {
  const { data, error } = await client().rpc('farm_report_data', { p_hours: hours })
  if (error) throw error
  return data || { species: [], alerts_critical: 0, alerts_watch: 0, readings: 0 }
}

export async function listMembers() {
  const { data, error } = await client().rpc('list_farm_members')
  if (error) throw error
  return data || []
}

// phone10 is the 10 digit Indian mobile number typed by the farmer.
export async function addMember(phone10) {
  const { data, error } = await client().rpc('add_farm_member', { p_phone: '91' + phone10 })
  if (error) throw error
  return data
}

export async function requestEmergency() {
  const { error } = await client().rpc('request_emergency_help')
  if (error) throw error
}

export async function saveVetPhone(userId, currentState, phone10) {
  const next = { ...(currentState || {}), vet_phone: phone10 }
  const { error } = await client().from('profiles').update({ onboarding_state: next }).eq('id', userId)
  if (error) throw error
}
