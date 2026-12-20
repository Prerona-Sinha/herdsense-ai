import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Search, Trash2 } from 'lucide-react'
import { api } from '../api/client.js'
import { usePolling } from '../hooks/usePolling.js'
import SpeciesFilter from '../components/SpeciesFilter.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import AddAnimalModal from '../components/AddAnimalModal.jsx'
import { formatRiskBar, formatRiskColor, getSpeciesMeta } from '../utils/formatters.js'

export default function Livestock() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [species, setSpecies] = useState(searchParams.get('species') || 'all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)

  const fetcher = useCallback(
    () => api.listAnimals({ species, status: statusFilter, search }),
    [species, statusFilter, search]
  )

  const { data: animals, loading, refresh } = usePolling(fetcher, 4000)

  const handleSpeciesChange = (next) => {
    setSpecies(next)
    if (next === 'all') {
      searchParams.delete('species')
    } else {
      searchParams.set('species', next)
    }
    setSearchParams(searchParams, { replace: true })
  }

  const handleDelete = async (animal) => {
    if (!window.confirm(`Remove ${animal.name} (${animal.tag_id}) and its telemetry history?`)) return
    await api.deleteAnimal(animal.id)
    refresh()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Livestock &amp; Poultry Flocks
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Individual collar telemetry for cattle/goats/sheep and coop-level monitoring for poultry.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Animal / Flock
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <SpeciesFilter value={species} onChange={handleSpeciesChange} />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-none">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search tag, name, zone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm w-full sm:w-56 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="all">All Statuses</option>
            <option value="healthy">Healthy</option>
            <option value="watch">Watch</option>
            <option value="critical">Critical</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Unit</th>
                <th className="px-4 py-3">Species</th>
                <th className="px-4 py-3">Zone</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Temp</th>
                <th className="px-4 py-3">Heart Rate</th>
                <th className="px-4 py-3">Activity</th>
                <th className="px-4 py-3">AI Risk Score</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && !animals ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                    Loading livestock units...
                  </td>
                </tr>
              ) : (animals || []).length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                    No matching animals or poultry flocks found.
                  </td>
                </tr>
              ) : (
                animals.map((a) => {
                  const meta = getSpeciesMeta(a.species)
                  const r = a.latest_reading
                  const risk = r ? r.risk_score : 0
                  return (
                    <tr key={a.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3">
                        <Link
                          to={`/livestock/${a.id}`}
                          className="font-bold text-slate-900 hover:text-emerald-700"
                        >
                          {a.name}
                        </Link>
                        <div className="text-xs text-slate-500">
                          {a.tag_id}
                          {a.tracking_mode === 'flock' ? ` · ${a.flock_size} birds` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold border ${meta.bg} ${meta.text} ${meta.border}`}>
                          <span>{meta.badge}</span> {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{a.barn_zone}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={a.status} />
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {r ? `${r.body_temp_c}°C` : '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {r ? `${r.heart_rate_bpm} bpm` : '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {r ? r.activity_index : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {r ? (
                          <div className="flex items-center gap-2 min-w-[110px]">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${formatRiskBar(risk)}`}
                                style={{ width: `${Math.min(100, risk)}%` }}
                              />
                            </div>
                            <span className={`text-xs font-bold w-8 text-right ${formatRiskColor(risk)}`}>
                              {Math.round(risk)}
                            </span>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Link
                          to={`/livestock/${a.id}`}
                          className="text-xs font-semibold text-emerald-700 hover:underline mr-3"
                        >
                          Inspect
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(a)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Delete unit"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AddAnimalModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={refresh}
      />
    </div>
  )
}
