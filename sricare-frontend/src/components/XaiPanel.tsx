interface XaiPanelProps {
  score?: number
  compatibilityType?: string
  responseLikelihood?: number
  explanation?: string
  contributions?: Record<string, number>
}

const LABELS: Record<string, { label: string; color: string }> = {
  distance: { label: 'Proximity', color: 'bg-blue-500' },
  compatibility: { label: 'Blood compatibility', color: 'bg-red-500' },
  rank: { label: 'Donor rank / trust', color: 'bg-amber-500' },
  availability: { label: 'Availability / stock', color: 'bg-emerald-500' },
  rarity: { label: 'Group rarity', color: 'bg-purple-500' },
  response: { label: 'Response likelihood', color: 'bg-cyan-500' },
}

export default function XaiPanel({
  score,
  compatibilityType,
  responseLikelihood,
  explanation,
  contributions,
}: XaiPanelProps) {
  if (score === undefined && !explanation) return null

  return (
    <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/90 p-3 text-xs">
      <div className="mb-1.5 flex flex-wrap items-center gap-2">
        {score !== undefined && (
          <span className="rounded-full bg-brand-600 px-2 py-0.5 font-bold text-white">
            Score {score.toFixed(1)}/100
          </span>
        )}
        {compatibilityType && (
          <span
            className={`rounded-full px-2 py-0.5 font-semibold ${
              compatibilityType === 'EXACT'
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {compatibilityType === 'EXACT' ? 'Exact group' : 'Compatible group'}
          </span>
        )}
        {responseLikelihood !== undefined && (
          <span className="rounded-full bg-blue-100 px-2 py-0.5 font-semibold text-blue-700">
            ~{Math.round(responseLikelihood * 100)}% reply chance
          </span>
        )}
      </div>
      {explanation && <p className="mb-2 leading-relaxed text-slate-600">{explanation}</p>}
      {contributions && Object.keys(contributions).length > 0 && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
          {Object.entries(contributions).map(([key, pct]) => {
            const meta = LABELS[key] ?? { label: key, color: 'bg-slate-500' }
            return (
              <div key={key}>
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>{meta.label}</span>
                  <span className="font-semibold text-slate-700">{pct.toFixed(1)}%</span>
                </div>
                <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full ${meta.color}`}
                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
