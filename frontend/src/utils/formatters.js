export const SPECIES_META = {
  cattle: { label: 'Cattle', short: 'Cow', color: '#059669', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', badge: '🐄' },
  goat: { label: 'Goats', short: 'Goat', color: '#d97706', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', badge: '🐐' },
  sheep: { label: 'Sheep', short: 'Sheep', color: '#6366f1', bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', badge: '🐑' },
  poultry: { label: 'Poultry', short: 'Coop', color: '#0ea5e9', bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200', badge: '🐔' },
}

export function getSpeciesMeta(species) {
  return SPECIES_META[species] || {
    label: species || 'Unknown',
    short: species || 'Unit',
    color: '#64748b',
    bg: 'bg-slate-50',
    text: 'text-slate-700',
    border: 'border-slate-200',
    badge: '🐾',
  }
}

export function formatTimeShort(iso) {
  if (!iso) return '—'
  const date = new Date(iso.endsWith('Z') ? iso : `${iso}Z`)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function formatDateTime(iso) {
  if (!iso) return '—'
  const date = new Date(iso.endsWith('Z') ? iso : `${iso}Z`)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatRiskColor(score) {
  if (score >= 78) return 'text-rose-600'
  if (score >= 55) return 'text-amber-600'
  return 'text-emerald-600'
}

export function formatRiskBar(score) {
  if (score >= 78) return 'bg-rose-500'
  if (score >= 55) return 'bg-amber-500'
  return 'bg-emerald-500'
}
