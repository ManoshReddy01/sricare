import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { API_BASE } from '../config'

interface GroupMetric {
  trainDays: number
  holdoutDays: number
  trainRange: string
  holdoutRange: string
  avgActualDaily: number
  mae: number
  rmse: number
  mapePct: number
  r2: number
  topFeatures?: { feature: string; importancePct: number }[]
}

interface MohBenchmark {
  dataset: string
  license: string
  totalRows: number
  fullDateRange: string
  targetType: string
  holdoutDays: number
  metricsByBloodGroup: Record<string, GroupMetric>
}

interface LiveForecastPoint {
  date: string
  predictedDemand: number
  lowerBound: number | null
  upperBound: number | null
}

interface HoldoutPoint {
  date: string
  actual: number
  predicted: number
}

interface LiveXgboostResponse {
  bloodGroup: string
  model: string
  modelVersion: string
  dataType: string
  source: string
  trainingDays: number
  trainingRange: string
  horizonDays: number
  predictions: LiveForecastPoint[]
  validation?: {
    holdoutDays: number
    trainDays: number
    mae: number
    rmse: number
    mapePct: number
    r2: number
  }
  holdoutComparison?: HoldoutPoint[]
  featureImportance?: { feature: string; importancePct: number }[]
  notice?: string
}

const ABO_GROUPS = ['ALL', 'O', 'A', 'B', 'AB'] as const

export default function MohBenchmarkCard() {
  const { t } = useTranslation()
  const [data, setData] = useState<MohBenchmark | null>(null)
  const [group, setGroup] = useState<(typeof ABO_GROUPS)[number]>('ALL')
  const [horizon, setHorizon] = useState<7 | 14 | 30>(14)
  const [live, setLive] = useState<LiveXgboostResponse | null>(null)
  const [liveKey, setLiveKey] = useState('')
  const [liveError, setLiveError] = useState('')
  const currentKey = `${group}:${horizon}`
  const loadingLive = liveKey !== currentKey

  useEffect(() => {
    let active = true
    fetch(`${API_BASE}/api/ml/moh/benchmark`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.metricsByBloodGroup) setData(d)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    const key = `${group}:${horizon}`
    fetch(`${API_BASE}/api/ml/forecast/xgboost-live?bloodGroup=${encodeURIComponent(group)}&days=${horizon}`)
      .then(async (r) => {
        const body = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(body.message || body.detail || 'Live XGBoost forecast requires the Python ML service on port 8001.')
        return body as LiveXgboostResponse
      })
      .then((d) => {
        if (active) {
          setLive(d)
          setLiveError('')
          setLiveKey(key)
        }
      })
      .catch((e: Error) => {
        if (active) {
          setLive(null)
          setLiveError(e.message)
          setLiveKey(key)
        }
      })
    return () => {
      active = false
    }
  }, [group, horizon])

  if (!data) return null

  const maxPred = live
    ? Math.max(1, ...live.predictions.map((p) => p.upperBound ?? p.predictedDemand))
    : 1
  const maxHoldout = live?.holdoutComparison?.length
    ? Math.max(1, ...live.holdoutComparison.flatMap((h) => [h.actual, h.predicted]))
    : 1

  return (
    <div className="card space-y-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="section-title mb-0">
            {t('analytics.mohTitle')}
          </p>
          <p className="text-xs text-slate-500">
            {data.dataset} · {data.totalRows.toLocaleString()} daily rows ({data.fullDateRange}) · {data.license}
          </p>
        </div>
        <span className="rounded-full bg-indigo-100 px-3 py-1 text-[11px] font-bold text-indigo-800">
          {data.holdoutDays}-Day Chronological Holdout
        </span>
      </div>

      {/* Benchmark KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {Object.entries(data.metricsByBloodGroup).map(([g, m]) => {
          const isSelected = g === group
          return (
            <button
              key={g}
              type="button"
              onClick={() => ABO_GROUPS.includes(g as (typeof ABO_GROUPS)[number]) && setGroup(g as (typeof ABO_GROUPS)[number])}
              className={`rounded-2xl border p-3.5 text-center shadow-sm transition ${
                isSelected
                  ? 'border-indigo-400 bg-indigo-50/70 ring-1 ring-indigo-300'
                  : 'border-slate-200 bg-gradient-to-br from-white to-slate-50 hover:border-indigo-200'
              }`}
            >
              <p className="text-xs font-bold text-brand-700">Group {g}</p>
              <p className="mt-1 text-2xl font-extrabold text-ink">{(m.r2 * 100).toFixed(1)}%</p>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">R² Score</p>
              <div className="mt-2 border-t border-slate-100 pt-2 text-[10px] text-slate-600">
                MAPE <b>{m.mapePct}%</b> · MAE {m.mae}
              </div>
            </button>
          )
        })}
      </div>

      {/* Interactive Live XGBoost Forecast */}
      <div className="rounded-2xl border border-indigo-100 bg-slate-50/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-ink">
              Live XGBoost Forecast — Group {group} ({horizon} days)
            </p>
            <p className="text-[11px] text-slate-500">
              Click any group card above or adjust horizon to run live XGBRegressor inference with 90% prediction intervals.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={group}
              onChange={(e) => setGroup(e.target.value as (typeof ABO_GROUPS)[number])}
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-ink"
            >
              {ABO_GROUPS.map((g) => (
                <option key={g} value={g}>
                  Group {g}
                </option>
              ))}
            </select>
            <div className="flex rounded-full bg-white p-0.5 text-xs shadow-sm ring-1 ring-slate-200">
              {([7, 14, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setHorizon(d)}
                  className={`rounded-full px-2.5 py-1 font-semibold transition ${
                    horizon === d ? 'bg-indigo-600 text-white' : 'text-slate-500'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>
        </div>

        {loadingLive && (
          <p className="py-4 text-center text-xs text-slate-500">
            Running XGBoost model on real MoH-Malaysia time series…
          </p>
        )}

        {!loadingLive && liveError && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            {liveError}
          </p>
        )}

        {!loadingLive && live && (
          <div className="space-y-4">
            {/* Forward Forecast Bars with 90% CI */}
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                <span className="font-semibold text-slate-700">
                  {horizon}-Day Forward Prediction (with 90% residual interval)
                </span>
                {live.validation && (
                  <span>
                    Holdout R² <b className="text-indigo-700">{live.validation.r2.toFixed(4)}</b> · MAPE{' '}
                    <b>{live.validation.mapePct}%</b> · MAE <b>{live.validation.mae}</b>
                  </span>
                )}
              </div>
              <div className="flex h-28 items-end gap-1 rounded-xl border border-slate-200 bg-white px-2 pb-2 pt-3">
                {live.predictions.map((p) => {
                  const upper = p.upperBound ?? p.predictedDemand
                  const hPred = Math.max(6, Math.min(100, (p.predictedDemand / maxPred) * 100))
                  const hUp = Math.max(hPred, Math.min(100, (upper / maxPred) * 100))
                  return (
                    <div
                      key={p.date}
                      title={`${p.date}: ${p.predictedDemand} (90% CI: ${p.lowerBound ?? '—'}–${p.upperBound ?? '—'})`}
                      className="relative flex h-full flex-1 items-end justify-center"
                    >
                      {p.upperBound != null && (
                        <div className="absolute bottom-0 w-full rounded-t bg-indigo-100" style={{ height: `${hUp}%` }} />
                      )}
                      <div
                        className="relative z-10 w-full rounded-t bg-indigo-600 transition hover:bg-indigo-700"
                        style={{ height: `${hPred}%` }}
                      />
                    </div>
                  )
                })}
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                <span>{live.predictions[0]?.date}</span>
                <span>XGBoost forecast (dark) · 90% upper bound (light)</span>
                <span>{live.predictions[live.predictions.length - 1]?.date}</span>
              </div>
            </div>

            {/* Holdout Actual vs Predicted + Feature Importance */}
            <div className="grid gap-4 lg:grid-cols-2">
              {live.holdoutComparison && live.holdoutComparison.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="mb-2 text-[11px] font-semibold text-slate-700">
                    Actual vs XGBoost Predicted (Last {live.holdoutComparison.length} Holdout Days)
                  </p>
                  <div className="flex h-24 items-end gap-0.5">
                    {live.holdoutComparison.map((h) => (
                      <div
                        key={h.date}
                        title={`${h.date}: Actual ${h.actual} vs Pred ${h.predicted}`}
                        className="flex h-full flex-1 items-end gap-px"
                      >
                        <div
                          className="w-1/2 rounded-t bg-slate-300"
                          style={{ height: `${Math.max(4, (h.actual / maxHoldout) * 100)}%` }}
                        />
                        <div
                          className="w-1/2 rounded-t bg-emerald-500"
                          style={{ height: `${Math.max(4, (h.predicted / maxHoldout) * 100)}%` }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                    <span>{live.holdoutComparison[0]?.date}</span>
                    <span>Actual (gray) vs Predicted (green)</span>
                    <span>{live.holdoutComparison[live.holdoutComparison.length - 1]?.date}</span>
                  </div>
                </div>
              )}

              {live.featureImportance && live.featureImportance.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="mb-2 text-[11px] font-semibold text-slate-700">
                    Top XGBoost Feature Importance (XAI)
                  </p>
                  <div className="space-y-1.5">
                    {live.featureImportance.map((f) => (
                      <div key={f.feature}>
                        <div className="flex justify-between text-[11px] text-slate-600">
                          <span className="font-medium">{f.feature.replaceAll('_', ' ')}</span>
                          <span className="font-bold text-indigo-700">{f.importancePct.toFixed(1)}%</span>
                        </div>
                        <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-indigo-500"
                            style={{ width: `${Math.min(100, Math.max(2, f.importancePct))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-500">
        <b>Integrity note:</b> Target is real daily blood-donation supply (not local hospital transfusion requests). Demonstrates that SriCare&apos;s exact XGBoost lag/rolling feature pipeline generalizes strongly (R² = 0.77–0.89) once sufficient history accumulates.
      </p>
    </div>
  )
}
