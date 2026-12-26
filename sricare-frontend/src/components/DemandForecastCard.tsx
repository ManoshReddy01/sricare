import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { API_BASE } from '../config'
import { BLOOD_GROUPS } from '../constants'

interface ForecastPoint {
  date: string
  predictedDemand: number
  lowerBound: number | null
  upperBound: number | null
}

interface ComponentBreakdownItem {
  component: string
  label: string
  sharePct: number
  estimatedUnits: number
}

interface ForecastResponse {
  bloodGroup: string
  region: string
  component?: string
  horizonDays: number
  currentStockUnits: number
  totalForecastedDemand: number
  daysOfCoverage: number
  projectedShortageUnits: number
  riskLevel: string
  recommendation: string
  predictions: ForecastPoint[]
  componentBreakdown?: ComponentBreakdownItem[]
  modelVersion: string
  modelSource?: string
  isFallback?: boolean
  fallbackReason?: string | null
  syntheticData?: boolean
  trainingRecords?: number
  trainingDays?: number
  nonZeroDemandDays?: number
}

interface PolicyAction {
  bloodGroup: string
  unitsAvailable: number
  hoursSinceUpdate: number
  forecast7DayDemand: number
  action: string
  priority: number
  reason: string
}

interface PolicyResponse {
  bankId: number
  criticalActions: number
  staleActions: number
  healthyGroups: number
  recommendations: PolicyAction[]
}

const RISK_STYLE: Record<string, string> = {
  CRITICAL: 'bg-red-100 text-red-700 border-red-200',
  HIGH: 'bg-orange-100 text-orange-800 border-orange-200',
  MODERATE: 'bg-amber-100 text-amber-800 border-amber-200',
  LOW: 'bg-emerald-100 text-emerald-700 border-emerald-200',
}

const ACTION_STYLE: Record<string, string> = {
  EMERGENCY_TRANSFER: 'bg-red-600 text-white',
  MOBILIZE_DONORS: 'bg-orange-500 text-white',
  STALE_UPDATE_ALERT: 'bg-amber-500 text-white',
  NORMAL: 'bg-emerald-100 text-emerald-700',
}

const REGIONS = [
  'Vijayawada',
  'Machilipatnam',
  'Gudlavalleru',
  'Gudivada',
  'Guntur',
  'Visakhapatnam',
  'Tirupati',
  'Kakinada',
  'Rajahmundry',
  'Hyderabad',
]

export default function DemandForecastCard({ bankId }: { bankId: string }) {
  const { t } = useTranslation()
  const [group, setGroup] = useState('O-')
  const [region, setRegion] = useState('Hyderabad')
  const [component, setComponent] = useState<string>('ALL')
  const [horizon, setHorizon] = useState<7 | 14 | 30>(14)
  const [forecast, setForecast] = useState<ForecastResponse | null>(null)
  const [forecastKey, setForecastKey] = useState('')
  const [policy, setPolicy] = useState<PolicyResponse | null>(null)
  const [forecastError, setForecastError] = useState<string | null>(null)
  const currentForecastKey = `${group}:${horizon}:${region}:${component}`
  const loadingForecast = forecastKey !== currentForecastKey

  useEffect(() => {
    let active = true
    const key = `${group}:${horizon}:${region}:${component}`
    fetch(
      `${API_BASE}/api/ml/forecast/demand?bloodGroup=${encodeURIComponent(group)}&horizonDays=${horizon}&region=${encodeURIComponent(region)}&component=${encodeURIComponent(component)}`
    )
      .then(async (r) => {
        const body = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(body.message || body.detail || 'Demand forecast unavailable.')
        return body as ForecastResponse
      })
      .then((d) => {
        if (active) {
          setForecast(d)
          setForecastError(null)
          setForecastKey(key)
        }
      })
      .catch((e: Error) => {
        if (active) {
          setForecast(null)
          setForecastError(e.message)
          setForecastKey(key)
        }
      })
    return () => {
      active = false
    }
  }, [group, horizon, region, component])

  useEffect(() => {
    if (!bankId) return
    let active = true
    fetch(`${API_BASE}/api/ml/inventory/policy/${bankId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setPolicy(d)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [bankId])

  const maxUpper = forecast
    ? Math.max(1, ...forecast.predictions.map((p) => p.upperBound ?? p.predictedDemand))
    : 1

  const isRealXgboost = forecast?.modelSource === 'XGBOOST_REAL_MYSQL' && !forecast.isFallback

  return (
    <div className="card mb-6 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="section-title mb-0">{t('analytics.demandTitle')}</p>
          <p className="text-xs text-slate-500">
            {t('analytics.demandSubtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink"
          >
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            value={group}
            onChange={(e) => setGroup(e.target.value)}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink"
          >
            {BLOOD_GROUPS.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
          <select
            value={component}
            onChange={(e) => setComponent(e.target.value)}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink"
          >
            <option value="ALL">{t('analytics.allComponents')}</option>
            <option value="PRBC">{t('analytics.prbc')}</option>
            <option value="PLATELETS">{t('analytics.platelets')}</option>
            <option value="PLASMA">{t('analytics.plasma')}</option>
            <option value="WHOLE_BLOOD">{t('analytics.wholeBlood')}</option>
          </select>
          <div className="flex rounded-full bg-slate-100 p-0.5 text-xs">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                onClick={() => setHorizon(d)}
                className={`rounded-full px-2.5 py-1 font-semibold transition ${
                  horizon === d ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>
      </div>

      {loadingForecast && (
        <p className="mb-3 text-sm text-slate-500">Loading demand forecast for {group} ({region})…</p>
      )}

      {forecastError && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-900">
          <b>Forecast error:</b> {forecastError}
        </div>
      )}

      {forecast && (
        <>
          {isRealXgboost ? (
            <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
              <b>Live XGBoost (Real MySQL Data):</b> trained from {forecast.trainingRecords ?? 0} real hospital request
              records spanning {forecast.trainingDays ?? 0} calendar days ({forecast.nonZeroDemandDays ?? 0} active days).
            </div>
          ) : (
            <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <b>Seasonal Baseline Estimate (Fallback):</b> showing coverage estimate from live MySQL stock &amp; direct
              requests because XGBoost cannot train yet.{' '}
              {forecast.fallbackReason && <span className="block mt-1 text-[11px] opacity-90">{forecast.fallbackReason}</span>}
            </div>
          )}

          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">{t('analytics.systemStock', { group: forecast.bloodGroup })}</p>
              <p className="text-xl font-extrabold text-ink">{forecast.currentStockUnits} units</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">{t('analytics.horizonDemand', { days: horizon })}</p>
              <p className="text-xl font-extrabold text-ink">{forecast.totalForecastedDemand} units</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">{t('analytics.estCoverage')}</p>
              <p className="text-xl font-extrabold text-ink">{forecast.daysOfCoverage} days</p>
            </div>
            <div className={`rounded-xl border p-3 ${RISK_STYLE[forecast.riskLevel] || RISK_STYLE.LOW}`}>
              <p className="text-[11px] font-medium">{t('analytics.shortageRisk')}</p>
              <p className="text-xl font-extrabold">{forecast.riskLevel}</p>
            </div>
          </div>

          <p className="mb-4 rounded-xl bg-brand-50 px-3.5 py-2.5 text-xs font-medium text-brand-800">
            <b>{t('analytics.recommendation')}:</b> {forecast.recommendation}
          </p>

          {forecast.componentBreakdown && forecast.componentBreakdown.length > 0 && (
            <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {t('analytics.componentBreakdown', { days: horizon, region, group })}
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {forecast.componentBreakdown.map((item) => (
                  <button
                    key={item.component}
                    type="button"
                    onClick={() => setComponent(item.component)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left transition hover:border-brand-300"
                  >
                    <p className="text-[11px] font-semibold text-ink">{item.label}</p>
                    <p className="text-base font-extrabold text-brand-700">{item.estimatedUnits} u</p>
                    <p className="text-[10px] text-slate-400">{item.sharePct}% typical split</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mb-5">
            <div className="flex h-32 items-end gap-1 rounded-xl border border-slate-200 bg-white px-2 pb-2 pt-3">
              {forecast.predictions.map((p) => {
                const upper = p.upperBound ?? p.predictedDemand
                const hPred = Math.max(6, Math.min(100, (p.predictedDemand / maxUpper) * 100))
                const hUp = Math.max(hPred, Math.min(100, (upper / maxUpper) * 100))
                const tooltip =
                  p.lowerBound != null && p.upperBound != null
                    ? `${p.date}: ${p.predictedDemand}u (interval ${p.lowerBound}–${p.upperBound}u)`
                    : `${p.date}: ${p.predictedDemand} predicted units`
                return (
                  <div
                    key={p.date}
                    title={tooltip}
                    className="relative flex h-full flex-1 items-end justify-center"
                  >
                    {p.upperBound != null && (
                      <div
                        className="absolute bottom-0 w-full rounded-t bg-rose-100"
                        style={{ height: `${hUp}%` }}
                      />
                    )}
                    <div
                      className="relative z-10 w-full rounded-t bg-brand-600 transition hover:bg-brand-700"
                      style={{ height: `${hPred}%` }}
                    />
                  </div>
                )
              })}
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-slate-400">
              <span>{forecast.predictions[0]?.date}</span>
              <span>
                {isRealXgboost
                  ? 'Predicted demand (XGBoost, real MySQL data)'
                  : 'Baseline demand (crimson) · 90% upper bound (pink)'}
              </span>
              <span>{forecast.predictions[forecast.predictions.length - 1]?.date}</span>
            </div>
          </div>
        </>
      )}

      {bankId && policy && policy.recommendations.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            {t('analytics.adaptivePolicy')} — {policy.criticalActions} critical · {policy.staleActions} stale · {policy.healthyGroups} healthy
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {policy.recommendations.slice(0, 6).map((item) => (
              <div
                key={item.bloodGroup}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-ink">
                    {item.bloodGroup} · {item.unitsAvailable}u{' '}
                    <span className="font-normal text-slate-400">(7d: {item.forecast7DayDemand}u)</span>
                  </p>
                  <p className="truncate text-[11px] text-slate-500">{item.reason}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    ACTION_STYLE[item.action] || 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {item.action.replaceAll('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
