import { Link } from 'react-router-dom'
import { CheckCircle2, Eye, Flame } from 'lucide-react'
import StatusBadge from './StatusBadge.jsx'
import { formatDateTime, getSpeciesMeta } from '../utils/formatters.js'

export default function AlertCard({ alert, onUpdateStatus, compact = false }) {
  const sp = getSpeciesMeta(alert.species)

  return (
    <div
      className={`rounded-2xl border p-4 bg-white transition-shadow hover:shadow-sm ${
        alert.severity === 'critical' && alert.status !== 'resolved'
          ? 'border-rose-200 bg-rose-50/30'
          : 'border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
              alert.severity === 'critical'
                ? 'bg-rose-100 text-rose-700'
                : 'bg-amber-100 text-amber-700'
            }`}
          >
            <Flame className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-bold text-slate-900">{alert.title}</h4>
              <StatusBadge status={alert.status} />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <Link
                to={`/livestock/${alert.animal_id}`}
                className="font-semibold text-emerald-700 hover:underline"
              >
                {alert.animal_name || `Unit #${alert.animal_id}`} ({alert.animal_tag})
              </Link>
              <span>•</span>
              <span className={`px-1.5 py-0.5 rounded font-medium ${sp.bg} ${sp.text}`}>
                {sp.label}
              </span>
              {alert.barn_zone && (
                <>
                  <span>•</span>
                  <span>{alert.barn_zone}</span>
                </>
              )}
              <span>•</span>
              <span>{formatDateTime(alert.created_at)}</span>
            </div>
          </div>
        </div>
      </div>

      <p className="mt-2.5 text-xs text-slate-700 leading-relaxed">{alert.message}</p>

      {!compact && alert.top_factors && alert.top_factors.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {alert.top_factors.map((f) => (
            <span
              key={f.feature}
              className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                f.direction === 'normal'
                  ? 'bg-slate-50 text-slate-600 border-slate-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {f.label}: {f.value}
              {f.unit} (z={f.z_score})
            </span>
          ))}
        </div>
      )}

      {!compact && (
        <div className="mt-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
          <span className="font-semibold text-slate-800">Recommended check: </span>
          {alert.recommended_action}
        </div>
      )}

      {onUpdateStatus && alert.status !== 'resolved' && (
        <div className="mt-3 flex flex-wrap gap-2">
          {alert.status === 'active' && (
            <button
              type="button"
              onClick={() => onUpdateStatus(alert.id, 'acknowledged')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              Acknowledge
            </button>
          )}
          <button
            type="button"
            onClick={() => onUpdateStatus(alert.id, 'resolved')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Mark Resolved
          </button>
        </div>
      )}
    </div>
  )
}
