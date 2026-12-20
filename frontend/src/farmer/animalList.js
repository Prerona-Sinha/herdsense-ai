import { listAnimals } from './farmApi.js'

// Returns all animal records on farms the farmer belongs to, newest first.
export async function listMyAnimals(userId) {
  return listAnimals(userId)
}

export function totalsBySpecies(rows) {
  const totals = {}
  rows.forEach((r) => {
    totals[r.species] = (totals[r.species] || 0) + (r.flock_size || 1)
  })
  return totals
}
