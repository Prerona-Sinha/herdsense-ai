const OPTIONS = [
  { id: 'all', label: 'All Species' },
  { id: 'cattle', label: 'Cattle' },
  { id: 'goat', label: 'Goats' },
  { id: 'sheep', label: 'Sheep' },
  { id: 'poultry', label: 'Poultry' },
]

export default function SpeciesFilter({ value, onChange }) {
  return (
    <div className="inline-flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl">
      {OPTIONS.map((opt) => {
        const active = value === opt.id
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              active
                ? 'bg-white text-emerald-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}
