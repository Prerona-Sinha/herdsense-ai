import { supabase } from '../lib/supabase.js'

export const SPECIES = [
  { key: '1', code: 'cattle' },
  { key: '2', code: 'goat' },
  { key: '3', code: 'sheep' },
  { key: '4', code: 'poultry' },
  { key: '5', code: 'buffalo' },
]

// Finds a farm where the user is owner or manager, or creates one.
export async function ensureFarm(userId) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: memberships, error } = await supabase
    .from('farm_members')
    .select('farm_id,member_role')
    .eq('user_id', userId)
    .in('member_role', ['owner', 'manager'])
    .order('created_at', { ascending: true })
    .limit(1)
  if (error) throw error
  if (memberships && memberships.length > 0) return memberships[0].farm_id
  const { data, error: insertError } = await supabase
    .from('farms')
    .insert({ owner_id: userId, name: 'My Farm' })
    .select('id')
    .single()
  if (insertError) throw insertError
  return data.id
}

// Saves one group of animals (a flock) of a single species. A virtual sensor is attached automatically in the database.
export async function addFlock({ userId, species, count }) {
  const farmId = await ensureFarm(userId)
  const tag = (species.slice(0, 3) + '-' + Date.now().toString(36)).toUpperCase()
  const { error } = await supabase.from('animals').insert({
    farm_id: farmId,
    tag_id: tag,
    species,
    tracking_mode: 'flock',
    flock_size: count,
    registered_via: 'manual',
  })
  if (error) throw error
}
