import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatTimeShort } from '../utils/formatters.js'

function AnomalyDot({ cx, cy, payload, stroke }) {
  if (cx == null || cy == null) return null
  if (payload?.is_anomaly) {
    return (
      <circle
        cx={cx}
        cy={cy}
        r={5}
        fill="#e11d48"
        stroke="#ffffff"
        strokeWidth={2}
      />
    )
  }
  return <circle cx={cx} cy={cy} r={2.2} fill={stroke} opacity={0.6} />
}

export default function TelemetryChart({
  title,
  unit,
  data,
  dataKey,
  color = '#059669',
  normalMin,
  normalMax,
}) {
  const chartData = (data || []).map((row) => ({
    ...row,
    label: formatTimeShort(row.timestamp),
  }))

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          {normalMin != null && normalMax != null && (
            <p className="text-xs text-slate-500">
              Healthy band: {normalMin} – {normalMax} {unit}
            </p>
          )}
        </div>
        <span className="text-[11px] font-medium text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
          Red dot = anomaly
        </span>
      </div>

      <div className="h-[220px] w-full">
        {chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-400">
            Waiting for telemetry readings...
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={{ stroke: '#cbd5e1' }}
                minTickGap={24}
              />
              <YAxis
                domain={['auto', 'auto']}
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
              />
              {normalMin != null && normalMax != null && (
                <ReferenceArea
                  y1={normalMin}
                  y2={normalMax}
                  fill="#10b981"
                  fillOpacity={0.08}
                />
              )}
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#e2e8f0',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
                formatter={(val) => [`${val} ${unit}`, title]}
              />
              <Line
                type="monotone"
                dataKey={dataKey}
                stroke={color}
                strokeWidth={2.2}
                dot={(props) => <AnomalyDot {...props} stroke={color} />}
                activeDot={{ r: 6 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
}
