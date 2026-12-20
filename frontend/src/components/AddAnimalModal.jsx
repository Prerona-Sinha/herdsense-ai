import { useState } from 'react'
import { X } from 'lucide-react'
import { api } from '../api/client.js'

const INITIAL = {
  tag_id: '',
  name: '',
  species: 'cattle',
  barn_zone: 'Dairy Barn A',
  flock_size: 1,
  age_months: 24,
  weight_kg: 450,
}

export default function AddAnimalModal({ open, onClose, onCreated }) {
  const [form, setForm] = useState(INITIAL)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  if (!open) return null

  const isPoultry = form.species === 'poultry'

  const handleSpeciesChange = (species) => {
    const defaults = {
      cattle: { flock_size: 1, age_months: 30, weight_kg: 520, barn_zone: 'Dairy Barn A' },
      goat: { flock_size: 1, age_months: 18, weight_kg: 45, barn_zone: 'Pen C1' },
      sheep: { flock_size: 1, age_months: 22, weight_kg: 60, barn_zone: 'Field East' },
      poultry: { flock_size: 200, age_months: 4, weight_kg: 2.1, barn_zone: 'Coop House 4' },
    }
    setForm((prev) => ({ ...prev, species, ...defaults[species] }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await api.createAnimal({
        ...form,
        flock_size: Number(form.flock_size),
        age_months: Number(form.age_months),
        weight_kg: Number(form.weight_kg),
      })
      setForm(INITIAL)
      if (onCreated) onCreated()
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-900">
            Register Animal / Flock
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Species</label>
            <select
              value={form.species}
              onChange={(e) => handleSpeciesChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="cattle">Cattle (Individual)</option>
              <option value="goat">Goat (Individual)</option>
              <option value="sheep">Sheep (Individual)</option>
              <option value="poultry">Poultry (Flock / Coop)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tag ID</label>
              <input
                required
                placeholder={isPoultry ? 'PLT-404' : 'CAT-107'}
                value={form.tag_id}
                onChange={(e) => setForm({ ...form, tag_id: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isPoultry ? 'Flock / Coop Name' : 'Animal Name'}
              </label>
              <input
                required
                placeholder={isPoultry ? 'Coop D' : 'Buttercup'}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Barn / Pasture Zone</label>
            <input
              required
              value={form.barn_zone}
              onChange={(e) => setForm({ ...form, barn_zone: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isPoultry ? 'Birds' : 'Count'}
              </label>
              <input
                type="number"
                min="1"
                required
                value={form.flock_size}
                onChange={(e) => setForm({ ...form, flock_size: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Age (mo)</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                required
                value={form.age_months}
                onChange={(e) => setForm({ ...form, age_months: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Weight (kg)</label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                required
                value={form.weight_kg}
                onChange={(e) => setForm({ ...form, weight_kg: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Add Unit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
