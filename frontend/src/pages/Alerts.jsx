import { useCallback, useState } from 'react'
import { api } from '../api/client.js'
import { usePolling } from '../hooks/usePolling.js'
import AlertCard from '../components/AlertCard.jsx'
import SpeciesFilter from '../components/SpeciesFilter.jsx'

export default function Alerts() {
  const [statusFilter, setStatusFilter] = useState('active')
  const [severityFilter, setSeverityFilter] = useState('all')
  const [speciesFilter, setSpeciesFilter] = useState('all')

  const fetcher = useCallback(
    () =>
      api.listAlerts({
        status: statusFilter,
        severity: severityFilter,
        species: speciesFilter,
      }),
    [statusFilter, severityFilter, speciesFilter]
  )

  const { data: alerts, loading, refresh } = usePolling(fetcher, 4000)

  const handleUpdateStatus = async (alertId, nextStatus) => {
    await api.updateAlertStatus(alertId, nextStatus)
    refresh()
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Alert Center
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Inspect explainable Isolation Forest alerts, acknowledge checks, and resolve incidents.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <SpeciesFilter value={speciesFilter} onChange={setSpeciesFilter} />

        <div className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="resolved">Resolved</option>
          </select>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="watch">Watch</option>
          </select>
        </div>
      </div>

      {/* List */}
      {loading && !alerts ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-400">
          Loading alerts...
        </div>
      ) : (alerts || []).length === 0 ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-8 text-center text-sm text-emerald-800">
          No alerts match the selected filters.
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <AlertCard
              key={alert.id}
              alert={alert}
              onUpdateStatus={handleUpdateStatus}
            />
          ))}
        </div>
      )}
    </div>
  )
}
