import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { API_BASE } from '../config'

interface ModelMetrics {
  accuracy: number
  precision: number
  recall: number
  f1: number
  roc_auc: number
}

interface FeatureImportanceItem {
  feature: string
  importancePct: number
}

interface BenchmarkResponse {
  dataset: string
  uciId?: number
  doi?: string
  license?: string
  source?: string
  records?: number
  num_rows?: number
  positiveRate?: number
  positive_rate?: number
  cvFolds?: number
  cv_folds?: number
  bestModel?: string
  best_model?: string
  metrics: Record<string, ModelMetrics>
  xgbFeatureImportance?: FeatureImportanceItem[]
  purpose?: string
  note?: string
}

interface DataStatusResponse {
  demandForecastData?: {
    connected?: boolean
    records?: number
    calendarSpanDays?: number
    nonZeroDemandDays?: number
    minRequiredDays?: number
    minRequiredNonZeroDays?: number
    xgboostReady?: boolean
    tableCounts?: Record<string, number>
    error?: string
  }
  donorBenchmarkData?: {
    ready?: boolean
    dataset?: string
    records?: number
    bestModel?: string
    source?: string
  }
}

interface PropensityResponse {
  model: string
  estimatedProbability: number
  propensityBand: string
  trainingRecords: number
  modelProbabilities: Record<string, number>
  warning: string
}

const BAND_STYLE: Record<string, string> = {
  HIGH: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  MODERATE: 'bg-amber-100 text-amber-800 border-amber-200',
  LOW: 'bg-rose-100 text-rose-800 border-rose-200',
}

export default function DonorReturnPredictorCard() {
  const { t } = useTranslation()
  const [status, setStatus] = useState<DataStatusResponse | null>(null)
  const [benchmark, setBenchmark] = useState<BenchmarkResponse | null>(null)
  const [benchError, setBenchError] = useState('')

  const [recency, setRecency] = useState('2')
  const [frequency, setFrequency] = useState('6')
  const [monetary, setMonetary] = useState('1500')
  const [time, setTime] = useState('24')
  const [selectedModel, setSelectedModel] = useState('XGBoost')
  const [prediction, setPrediction] = useState<PropensityResponse | null>(null)
  const [predicting, setPredicting] = useState(false)
  const [predError, setPredError] = useState('')

  useEffect(() => {
    let active = true
    fetch(`${API_BASE}/api/ml/data-status`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setStatus(d)
      })
      .catch(() => {})

    fetch(`${API_BASE}/api/ml/donor/benchmark`)
      .then(async (r) => {
        const body = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(body.message || body.detail || 'Benchmark unavailable')
        return body as BenchmarkResponse
      })
      .then((d) => {
        if (active) setBenchmark(d)
      })
      .catch((e: Error) => {
        if (active) setBenchError(e.message)
      })

    return () => {
      active = false
    }
  }, [])

  const runPrediction = async () => {
    setPredicting(true)
    setPredError('')
    try {
      const modelQuery = selectedModel ? `&model=${encodeURIComponent(selectedModel)}` : ''
      const url = `${API_BASE}/api/ml/donor/return-propensity?recency=${encodeURIComponent(
        recency
      )}&frequency=${encodeURIComponent(frequency)}&monetary=${encodeURIComponent(
        monetary
      )}&time=${encodeURIComponent(time)}${modelQuery}`
      const r = await fetch(url)
      const body = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(body.message || body.detail || 'Prediction failed')
      setPrediction(body as PropensityResponse)
    } catch (e) {
      setPrediction(null)
      setPredError(e instanceof Error ? e.message : 'Prediction failed')
    } finally {
      setPredicting(false)
    }
  }

  const totalRecords = benchmark?.records ?? benchmark?.num_rows ?? 748
  const posRate = benchmark?.positiveRate ?? benchmark?.positive_rate ?? 0.238
  const folds = benchmark?.cvFolds ?? benchmark?.cv_folds ?? 5
  const bestModelName = benchmark?.bestModel ?? benchmark?.best_model
  const counts = status?.demandForecastData?.tableCounts

  return (
    <div className="space-y-6">
      {/* Live Real-Data Status */}
      <div className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="section-title mb-0">{t('analytics.readinessTitle')}</p>
            <p className="text-xs text-slate-500">
              Real UCI Blood Transfusion dataset (748 donor records, DOI 10.24432/C5GS39, CC BY 4.0) + live SriCare MySQL.
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-bold ${
              status?.demandForecastData?.xgboostReady
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {status?.demandForecastData?.xgboostReady
              ? 'XGBoost Live (MySQL)'
              : 'Demand: Baseline Mode'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
            <p className="text-xl font-extrabold text-ink">{counts?.donors ?? '—'}</p>
            <p className="text-[11px] text-slate-500">Donors in MySQL</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
            <p className="text-xl font-extrabold text-ink">{counts?.bloodBanks ?? '—'}</p>
            <p className="text-[11px] text-slate-500">Blood banks</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
            <p className="text-xl font-extrabold text-ink">{counts?.totalStockUnits ?? '—'}</p>
            <p className="text-[11px] text-slate-500">Units in stock</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
            <p className="text-xl font-extrabold text-ink">
              {status?.demandForecastData?.records ?? counts?.bloodRequests ?? '—'}
            </p>
            <p className="text-[11px] text-slate-500">Hospital requests</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
            <p className="text-xl font-extrabold text-ink">{counts?.directDonorRequests ?? '—'}</p>
            <p className="text-[11px] text-slate-500">Direct requests</p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center">
            <p className="text-xl font-extrabold text-emerald-800">{totalRecords}</p>
            <p className="text-[11px] text-emerald-700">UCI real records</p>
          </div>
        </div>

        {status?.demandForecastData && !status.demandForecastData.xgboostReady && (
          <p className="mt-3 text-[11px] text-slate-500">
            Hospital request history: {status.demandForecastData.calendarSpanDays ?? 0} calendar days /{' '}
            {status.demandForecastData.nonZeroDemandDays ?? 0} active days (XGBoost needs{' '}
            {status.demandForecastData.minRequiredDays ?? 90} days &amp;{' '}
            {status.demandForecastData.minRequiredNonZeroDays ?? 30} active days).
          </p>
        )}
      </div>

      {/* Real UCI Donor Return Benchmark Table */}
      <div className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="section-title mb-0">{t('analytics.uciBenchmarkTitle')}</p>
            <p className="text-xs text-slate-500">
              {folds}-fold Stratified CV on {totalRecords} donors · Positive rate {(posRate * 100).toFixed(1)}%
              {benchmark?.source ? ` · Source: ${benchmark.source}` : ''}
            </p>
          </div>
          {bestModelName && (
            <span className="rounded-full bg-brand-50 px-3 py-1 text-[11px] font-bold text-brand-700">
              Best ROC-AUC: {bestModelName}
            </span>
          )}
        </div>

        {benchError && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            {benchError}
          </p>
        )}

        {benchmark?.metrics && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Model</th>
                  <th className="py-2 px-3 font-semibold">Accuracy</th>
                  <th className="py-2 px-3 font-semibold">Precision</th>
                  <th className="py-2 px-3 font-semibold">Recall</th>
                  <th className="py-2 px-3 font-semibold">F1</th>
                  <th className="py-2 pl-3 font-semibold">ROC-AUC</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(benchmark.metrics).map(([name, m]) => {
                  const isBest = name === bestModelName
                  const isXgb = name === 'XGBoost'
                  return (
                    <tr
                      key={name}
                      className={`border-b border-slate-100 last:border-0 ${isBest || isXgb ? 'bg-brand-50/40 font-semibold' : ''}`}
                    >
                      <td className="py-2.5 pr-3 text-ink">
                        {name}{' '}
                        {isBest && (
                          <span className="ml-1 rounded bg-brand-100 px-1.5 py-0.5 text-[10px] text-brand-700">
                            BEST AUC
                          </span>
                        )}
                        {isXgb && !isBest && (
                          <span className="ml-1 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] text-indigo-700">
                            XGBOOST
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">{(m.accuracy * 100).toFixed(1)}%</td>
                      <td className="py-2.5 px-3">{(m.precision * 100).toFixed(1)}%</td>
                      <td className="py-2.5 px-3">{(m.recall * 100).toFixed(1)}%</td>
                      <td className="py-2.5 px-3">{(m.f1 * 100).toFixed(1)}%</td>
                      <td className="py-2.5 pl-3 text-brand-700">{m.roc_auc.toFixed(4)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {benchmark?.xgbFeatureImportance && benchmark.xgbFeatureImportance.length > 0 && (
          <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-indigo-800">
              XGBoost Classifier Feature Importance (XAI)
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {benchmark.xgbFeatureImportance.map((item) => (
                <div key={item.feature}>
                  <div className="flex justify-between text-[11px] text-slate-700">
                    <span className="font-medium">{item.feature.replaceAll('_', ' ')}</span>
                    <span className="font-bold text-indigo-700">{item.importancePct.toFixed(1)}%</span>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-indigo-100">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${Math.min(100, Math.max(2, item.importancePct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {benchmark?.note && (
          <p className="mt-2 text-[11px] text-amber-700">{benchmark.note}</p>
        )}
      </div>

      {/* Interactive Donor Return Propensity Predictor */}
      <div className="card p-5">
        <p className="section-title mb-1">{t('analytics.rfmtTitle')}</p>
        <p className="mb-4 text-xs text-slate-500">
          Enter a donor&apos;s RFMT history to get a live probability estimate from the models trained on real UCI data.
        </p>

        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="text-xs font-medium text-slate-600">
            Recency (months)
            <input
              type="number"
              min={0}
              value={recency}
              onChange={(e) => setRecency(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-ink"
            />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Frequency (times)
            <input
              type="number"
              min={1}
              value={frequency}
              onChange={(e) => setFrequency(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-ink"
            />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Total blood (c.c.)
            <input
              type="number"
              min={250}
              step={250}
              value={monetary}
              onChange={(e) => setMonetary(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-ink"
            />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Time since 1st (months)
            <input
              type="number"
              min={1}
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-ink"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-ink"
          >
            <option value="XGBoost">Model: XGBoost (Recommended Balanced)</option>
            <option value="LogisticRegression">Model: Logistic Regression (Best AUC)</option>
            <option value="RandomForest">Model: Random Forest (Balanced)</option>
            <option value="GradientBoosting">Model: Gradient Boosting</option>
          </select>
          <button onClick={runPrediction} disabled={predicting} className="btn-primary btn-sm">
            {predicting ? t('common.loading') : t('analytics.predictBtn')}
          </button>
        </div>

        {predError && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            {predError}
          </div>
        )}

        {prediction && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-xs text-slate-500">Estimated Re-Donation Probability ({prediction.model})</p>
                <p className="text-3xl font-extrabold text-brand-700">
                  {(prediction.estimatedProbability * 100).toFixed(1)}%
                </p>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-bold ${
                  BAND_STYLE[prediction.propensityBand] || BAND_STYLE.MODERATE
                }`}
              >
                {prediction.propensityBand} LIKELIHOOD
              </span>
              <div className="ml-auto flex flex-wrap gap-2">
                {Object.entries(prediction.modelProbabilities).map(([name, prob]) => (
                  <div key={name} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-center">
                    <p className="text-[10px] text-slate-500">{name}</p>
                    <p className="text-xs font-bold text-ink">{(prob * 100).toFixed(1)}%</p>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-slate-500">{prediction.warning}</p>
          </div>
        )}
      </div>
    </div>
  )
}
