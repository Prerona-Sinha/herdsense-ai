import { supabase } from '../lib/supabase.js'

// Returns all animal records on farms owned by this farmer, newest first.
export async function listMyAnimals(userId) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: farms, error } = await supabase.from('farms').select('id').eq('owner_id', userId)
  if (error) throw error
  if (!farms || farms.length === 0) return []
  const { data, error: animalsError } = await supabase
    .from('animals')
    .select('id,tag_id,species,flock_size,created_at')
    .in('farm_id', farms.map((f) => f.id))
    .order('created_at', { ascending: false })
  if (animalsError) throw animalsError
  return data || []
}

export function totalsBySpecies(rows) {
  const totals = {}
  rows.forEach((r) => {
    totals[r.species] = (totals[r.species] || 0) + (r.flock_size || 1)
  })
  return totals
}
