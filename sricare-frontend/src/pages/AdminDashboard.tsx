import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import AppShell from '../components/AppShell'
import DonorReturnPredictorCard from '../components/DonorReturnPredictorCard'
import MohBenchmarkCard from '../components/MohBenchmarkCard'
import AndhraPradeshPanel from '../components/AndhraPradeshPanel'
import { API_BASE } from '../config'
import { BankIcon, CalendarIcon, CheckIcon, CloseIcon, ClockIcon, FileIcon, HospitalIcon, PlusIcon, ShieldCheckIcon, UserIcon, UsersIcon } from '../components/icons'
import { Message } from '../components/ui'
import { Field, FormCard } from '../components/ui'

interface Camp {
  campId: number
  title: string
  description: string
  date: string
  time: string
  venue: string
  city: string
  address: string
  latitude: number | null
  longitude: number | null
  phone: string
  contactPerson: string
  bloodGroupsNeeded: string
  postedBy: number | null
  postedByRole: string
  status: string
  approvedBy: number | null
  createdAt: string
  isActive: boolean
}

interface Stats {
  usersByRole: Record<string, number>
  totalDonors: number
  totalPatients: number
  totalBloodBanks: number
  totalHospitals: number
  stockByGroup: Record<string, number>
  totalRequests: number
  pendingRequests: number
  acceptedRequests: number
  completedRequests: number
  totalDonations: number
  pendingCamps: number
  approvedCamps: number
}

interface EvalSummary {
  groupsTested: number
  optiMatchCoveragePct: number
  distanceBaselineCoveragePct: number
  optiMatchAvgTopScore: number
  optiMatchAvgTopDistanceKm: number
  distanceBaselineAvgTopDistanceKm: number
  criteria: string[]
  kaggleDataset: { name: string; file: string; script: string; features: string[] }
}

interface FederatedSummary {
  mode: string
  epsilon: number
  mechanism: string
  piiExposed: boolean
  participatingBanks: number
  participatingHospitals: number
  noisyTotalDonors: number
  noisyStockByGroup: Record<string, number>
}

interface AblationRow {
  variant: string
  coveragePct: number
  avgCandidates: number
  avgTopDistanceKm: number
  avgTopScore: number
  crossMatchTopPct: number
  avgLatencyMs: number
}

interface PrivacyRow {
  epsilon: number
  theoreticalStd: number
  donorMae: number
  donorRmse: number
  donorRelErrorPct: number
  stockMae: number
}

export default function AdminDashboard() {
  const { t } = useTranslation()
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [camps, setCamps] = useState<Camp[]>([])
  const [campsLoading, setCampsLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'overview' | 'camps' | 'bloodbanks' | 'ml'>('overview')
  const [evalSummary, setEvalSummary] = useState<EvalSummary | null>(null)
  const [ablationRows, setAblationRows] = useState<AblationRow[]>([])
  const [privacyRows, setPrivacyRows] = useState<PrivacyRow[]>([])
  const [fedSummary, setFedSummary] = useState<FederatedSummary | null>(null)
  const [epsilon, setEpsilon] = useState(1.0)
  const [showAddBank, setShowAddBank] = useState(false)
  const [bankForm, setBankForm] = useState({ name: '', licenseId: '', phone: '', email: '', address: '', city: '', pincode: '', latitude: '', longitude: '', password: '' })
  const [bankSubmitting, setBankSubmitting] = useState(false)
  const [bankMessage, setBankMessage] = useState('')

  const loadStats = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/stats`)
      if (res.ok) setStats(await res.json())
    } catch {
      // Ignore transient stats fetch errors
    } finally {
      setLoading(false)
    }
  }, [])

  const loadCamps = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/camps/pending`)
      if (res.ok) setCamps(await res.json())
    } catch {
      // Ignore transient camp list fetch errors
    } finally {
      setCampsLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    fetch(`${API_BASE}/api/admin/stats`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (active && data) setStats(data) })
      .catch(() => { /* ignore */ })
      .finally(() => { if (active) setLoading(false) })

    fetch(`${API_BASE}/api/admin/camps/pending`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (active && data) setCamps(data) })
      .catch(() => { /* ignore */ })
      .finally(() => { if (active) setCampsLoading(false) })

    fetch(`${API_BASE}/api/ml/evaluation/summary`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (active && data) setEvalSummary(data) })
      .catch(() => { /* ignore */ })

    fetch(`${API_BASE}/api/ml/evaluation/ablation`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (active && data?.variants) setAblationRows(data.variants) })
      .catch(() => { /* ignore */ })

    fetch(`${API_BASE}/api/ml/evaluation/privacy-utility?trials=200`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (active && data?.results) setPrivacyRows(data.results) })
      .catch(() => { /* ignore */ })

    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    fetch(`${API_BASE}/api/ml/federated/summary?epsilon=${epsilon}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (active && data) setFedSummary(data) })
      .catch(() => { /* ignore */ })
    return () => { active = false }
  }, [epsilon])

  const handleApproveCamp = async (campId: number) => {
    try {
      const adminId = localStorage.getItem('linkedId')
      await fetch(`${API_BASE}/api/admin/camps/${campId}/approve`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminId: adminId ? parseInt(adminId) : 1 })
      })
      loadCamps()
      loadStats()
    } catch {
      // Ignore transient approve error
    }
  }

  const handleRejectCamp = async (campId: number) => {
    try {
      await fetch(`${API_BASE}/api/admin/camps/${campId}/reject`, { method: 'PATCH' })
      loadCamps()
      loadStats()
    } catch {
      // Ignore transient reject error
    }
  }

  const handleAddBank = async () => {
    setBankSubmitting(true)
    setBankMessage('')
    try {
      const res = await fetch(`${API_BASE}/api/admin/bloodbanks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: bankForm.name,
          licenseId: bankForm.licenseId,
          phone: bankForm.phone,
          email: bankForm.email,
          address: bankForm.address,
          city: bankForm.city,
          pincode: bankForm.pincode,
          latitude: bankForm.latitude ? parseFloat(bankForm.latitude) : null,
          longitude: bankForm.longitude ? parseFloat(bankForm.longitude) : null,
          password: bankForm.password || null,
        })
      })
      if (res.ok) {
        setBankMessage(
          bankForm.password
            ? 'Blood bank added successfully and login account created!'
            : 'Blood bank added successfully!'
        )
        setBankForm({ name: '', licenseId: '', phone: '', email: '', address: '', city: '', pincode: '', latitude: '', longitude: '', password: '' })
        loadStats()
      } else {
        setBankMessage(await res.text())
      }
    } catch {
      setBankMessage('Could not connect to server.')
    } finally { setBankSubmitting(false) }
  }

  const formatNumber = (n: number) => n.toLocaleString('en-IN')

  if (loading && !stats) return (
    <AppShell title="Admin dashboard" width="xl">
      <div className="animate-pulse space-y-4">
        <div className="h-8 bg-slate-100 rounded w-1/4" />
        <div className="grid grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <div key={i} className="h-24 bg-slate-100 rounded" />)}
        </div>
      </div>
    </AppShell>
  )

  return (
    <AppShell
      title={t('adminDashboard.title')}
      subtitle={t('adminDashboard.subtitle')}
      width="xl"
    >
      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
        <button
          onClick={() => setActiveTab('overview')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'overview' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-ink'
          }`}
        >
          <ShieldCheckIcon className="h-5 w-5 inline" /> {t('adminDashboard.overview')}
        </button>
        <button
          onClick={() => setActiveTab('camps')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'camps' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-ink'
          }`}
        >
          <CalendarIcon className="h-5 w-5 inline" /> {t('adminDashboard.camps')}
        </button>
        <button
          onClick={() => setActiveTab('bloodbanks')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'bloodbanks' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-ink'
          }`}
        >
          <BankIcon className="h-5 w-5 inline" /> {t('adminDashboard.bloodBanks')}
        </button>
        <button
          onClick={() => setActiveTab('ml')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'ml' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-ink'
          }`}
        >
          <ShieldCheckIcon className="h-5 w-5 inline" /> ML &amp; FedBlood
        </button>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && stats && (
        <div className="space-y-6">
          {/* Key metrics */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">{t('adminDashboard.totalDonors')}</p>
                <UsersIcon className="h-6 w-6 text-blue-600" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-ink">{formatNumber(stats.totalDonors)}</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">{t('adminDashboard.totalPatients')}</p>
                <UserIcon className="h-6 w-6 text-green-600" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-ink">{formatNumber(stats.totalPatients)}</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">{t('adminDashboard.bloodBanksCount')}</p>
                <BankIcon className="h-6 w-6 text-emerald-600" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-ink">{formatNumber(stats.totalBloodBanks)}</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">{t('adminDashboard.hospitals')}</p>
                <HospitalIcon className="h-6 w-6 text-purple-600" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-ink">{formatNumber(stats.totalHospitals)}</p>
            </div>
          </div>

          {/* Blood stock */}
          <div className="card p-5">
            <p className="section-title">{t('adminDashboard.bloodStock')}</p>
            <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
              {Object.entries(stats.stockByGroup).map(([group, units]) => (
                <div key={group} className={`rounded-xl p-4 text-center ${units < 5 ? 'bg-red-50 border border-red-200' : 'bg-white border border-slate-200'}`}>
                  <p className="text-2xl font-extrabold text-ink">{units}</p>
                  <p className="text-xs font-semibold text-brand-700">{group}</p>
                  {units < 5 && <p className="text-[10px] text-red-600 font-semibold mt-1">LOW</p>}
                </div>
              ))}
            </div>
          </div>

          {/* Requests & donations */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">{t('adminDashboard.totalRequests')}</p>
                <FileIcon className="h-6 w-6 text-slate-600" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-ink">{formatNumber(stats.totalRequests)}</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">{t('adminDashboard.pending')}</p>
                <ClockIcon className="h-6 w-6 text-amber-600" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-ink">{formatNumber(stats.pendingRequests)}</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">{t('adminDashboard.accepted')}</p>
                <CheckIcon className="h-6 w-6 text-emerald-600" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-ink">{formatNumber(stats.acceptedRequests)}</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">{t('adminDashboard.completed')}</p>
                <ShieldCheckIcon className="h-6 w-6 text-blue-600" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-ink">{formatNumber(stats.completedRequests)}</p>
            </div>
          </div>

          <div className="card p-5">
            <p className="section-title">{t('adminDashboard.donationsRecorded')}</p>
            <p className="text-4xl font-extrabold text-ink">{formatNumber(stats.totalDonations)}</p>
          </div>
        </div>
      )}

      {/* Camps Tab */}
      {activeTab === 'camps' && (
        <div className="space-y-4">
          <p className="section-title">{t('adminDashboard.pendingApprovals')} ({camps.length})</p>
          {campsLoading ? (
            <p className="text-sm text-slate-400">Loading…</p>
          ) : camps.length === 0 ? (
            <div className="card p-8 text-center text-slate-400">No pending camps.</div>
          ) : (
            <div className="flex flex-col gap-3">
              {camps.map((camp) => (
                <div key={camp.campId} className="card p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-ink">{camp.title}</p>
                      <p className="text-sm text-slate-500">{camp.date} · {camp.time}</p>
                      <p className="text-sm text-slate-500">{camp.venue}, {camp.city}</p>
                      <p className="text-xs text-brand-700">Needed: {camp.bloodGroupsNeeded}</p>
                      <p className="text-xs text-slate-500">Submitted by: {camp.postedByRole || 'User'} (ID: {camp.postedBy})</p>
                      {camp.description && <p className="mt-2 text-sm text-slate-600 line-clamp-2">{camp.description}</p>}
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button onClick={() => handleApproveCamp(camp.campId)} className="btn-primary btn-sm">
                        <CheckIcon className="h-4 w-4" /> Approve
                      </button>
                      <button onClick={() => handleRejectCamp(camp.campId)} className="btn-outline btn-sm text-red-600 border-red-200 hover:bg-red-50">
                        <CloseIcon className="h-4 w-4" /> Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Blood Banks Tab */}
      {activeTab === 'bloodbanks' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <p className="section-title">Add blood bank</p>
            <button onClick={() => setShowAddBank(!showAddBank)} className="btn-primary btn-sm">
              <PlusIcon className="h-4 w-4" /> {showAddBank ? 'Hide' : 'Show form'}
            </button>
          </div>

          {showAddBank && (
            <FormCard
              title="Add blood bank"
              subtitle="Fill in the details. A login account will be created automatically."
              icon={<BankIcon className="h-6 w-6" />}
            >
              <div className="grid grid-cols-2 gap-4">
                <Field className="col-span-2" label="Name" name="name" value={bankForm.name} onChange={e => setBankForm({...bankForm, name: e.target.value})} placeholder="City Blood Bank" />
                <Field className="col-span-2" label="License ID" name="licenseId" value={bankForm.licenseId} onChange={e => setBankForm({...bankForm, licenseId: e.target.value})} placeholder="BB-TS-1042" />
                <Field label="Phone" name="phone" value={bankForm.phone} onChange={e => setBankForm({...bankForm, phone: e.target.value})} placeholder="+91 XXXXX XXXXX" />
                <Field label="Email" name="email" type="email" value={bankForm.email} onChange={e => setBankForm({...bankForm, email: e.target.value})} placeholder="bank@email.com" />
                <Field label="City" name="city" value={bankForm.city} onChange={e => setBankForm({...bankForm, city: e.target.value})} placeholder="Hyderabad" />
                <Field label="Pincode" name="pincode" value={bankForm.pincode} onChange={e => setBankForm({...bankForm, pincode: e.target.value})} placeholder="500001" />
                <Field className="col-span-2" label="Address" name="address" value={bankForm.address} onChange={e => setBankForm({...bankForm, address: e.target.value})} placeholder="Street, area" />
                <Field label="Latitude" name="latitude" value={bankForm.latitude} onChange={e => setBankForm({...bankForm, latitude: e.target.value})} placeholder="17.4399" />
                <Field label="Longitude" name="longitude" value={bankForm.longitude} onChange={e => setBankForm({...bankForm, longitude: e.target.value})} placeholder="78.4983" />
                <Field className="col-span-2" label="Password for login" name="password" type="password" value={bankForm.password} onChange={e => setBankForm({...bankForm, password: e.target.value})} placeholder="Create password" />
              </div>
              <Message text={bankMessage} />
              <button onClick={handleAddBank} disabled={bankSubmitting} className="btn-primary w-full py-3 mt-2">
                {bankSubmitting ? 'Adding…' : 'Add blood bank'}
              </button>
            </FormCard>
          )}

          <div className="card p-5">
            <p className="section-title">Blood bank count: {stats?.totalBloodBanks || 0}</p>
            <p className="text-sm text-slate-500">Use the form above to add new blood banks. They will appear in patient searches immediately.</p>
          </div>
        </div>
      )}

      {/* ML & FedBlood Tab */}
      {activeTab === 'ml' && (
        <div className="space-y-6">
          {evalSummary && (
            <div className="card p-5">
              <p className="section-title">{t('analytics.evalTitle')}</p>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="text-xs font-medium text-emerald-700">OptiMatch Coverage</p>
                  <p className="mt-1 text-2xl font-extrabold text-emerald-800">{evalSummary.optiMatchCoveragePct}%</p>
                  <p className="text-[11px] text-emerald-700">Across {evalSummary.groupsTested} blood groups</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-500">Distance-Only Coverage</p>
                  <p className="mt-1 text-2xl font-extrabold text-ink">{evalSummary.distanceBaselineCoveragePct}%</p>
                  <p className="text-[11px] text-slate-500">Exact-group baseline</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-500">Avg Top Match Score</p>
                  <p className="mt-1 text-2xl font-extrabold text-brand-700">{evalSummary.optiMatchAvgTopScore}/100</p>
                  <p className="text-[11px] text-slate-500">6-criteria XAI score</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-500">Avg Top Distance</p>
                  <p className="mt-1 text-2xl font-extrabold text-ink">{evalSummary.optiMatchAvgTopDistanceKm} km</p>
                  <p className="text-[11px] text-slate-500">vs {evalSummary.distanceBaselineAvgTopDistanceKm} km baseline</p>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-500">
                Criteria: {evalSummary.criteria.join(' · ')}
              </p>
            </div>
          )}

          {fedSummary && (
            <div className="card p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="section-title mb-0">{t('analytics.fedTitle')}</p>
                  <p className="text-xs text-slate-500">
                    Mechanism: {fedSummary.mechanism} · PII exposed: <b>{fedSummary.piiExposed ? 'YES' : 'NO'}</b>
                  </p>
                </div>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                  <span>ε = {epsilon.toFixed(1)}</span>
                  <input
                    type="range"
                    min={0.2}
                    max={5.0}
                    step={0.2}
                    value={epsilon}
                    onChange={(e) => setEpsilon(parseFloat(e.target.value))}
                  />
                </label>
              </div>
              <div className="mb-4 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">Banks</p>
                  <p className="text-xl font-extrabold text-ink">{fedSummary.participatingBanks}</p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">Hospitals</p>
                  <p className="text-xl font-extrabold text-ink">{fedSummary.participatingHospitals}</p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">Noisy Donors (DP)</p>
                  <p className="text-xl font-extrabold text-brand-700">{fedSummary.noisyTotalDonors}</p>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {Object.entries(fedSummary.noisyStockByGroup).map(([g, units]) => (
                  <div key={g} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                    <p className="text-lg font-extrabold text-ink">{units}</p>
                    <p className="text-[11px] font-semibold text-brand-700">{g}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {ablationRows.length > 0 && (
            <div className="card p-5">
              <p className="section-title">{t('analytics.ablationTitle')}</p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Configuration</th>
                      <th className="py-2 px-3 font-semibold">Coverage</th>
                      <th className="py-2 px-3 font-semibold">Avg Candidates</th>
                      <th className="py-2 px-3 font-semibold">Top-1 Dist.</th>
                      <th className="py-2 px-3 font-semibold">Top-1 Score</th>
                      <th className="py-2 px-3 font-semibold">Cross-Match %</th>
                      <th className="py-2 pl-3 font-semibold">Latency</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ablationRows.map((row) => (
                      <tr key={row.variant} className="border-b border-slate-100 last:border-0">
                        <td className="py-2 pr-3 font-semibold text-ink">{row.variant}</td>
                        <td className="py-2 px-3">{row.coveragePct}%</td>
                        <td className="py-2 px-3">{row.avgCandidates}</td>
                        <td className="py-2 px-3">{row.avgTopDistanceKm} km</td>
                        <td className="py-2 px-3 text-brand-700 font-semibold">{row.avgTopScore}</td>
                        <td className="py-2 px-3">{row.crossMatchTopPct}%</td>
                        <td className="py-2 pl-3">{row.avgLatencyMs} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {privacyRows.length > 0 && (
            <div className="card p-5">
              <p className="section-title">{t('analytics.dpTitle')}</p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">ε</th>
                      <th className="py-2 px-3 font-semibold">Laplace σ (√2/ε)</th>
                      <th className="py-2 px-3 font-semibold">Donor MAE</th>
                      <th className="py-2 px-3 font-semibold">Donor RMSE</th>
                      <th className="py-2 px-3 font-semibold">Rel. Error</th>
                      <th className="py-2 pl-3 font-semibold">Stock MAE (units)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {privacyRows.map((row) => (
                      <tr key={row.epsilon} className="border-b border-slate-100 last:border-0">
                        <td className="py-2 pr-3 font-semibold text-ink">{row.epsilon.toFixed(1)}</td>
                        <td className="py-2 px-3">{row.theoreticalStd}</td>
                        <td className="py-2 px-3">{row.donorMae}</td>
                        <td className="py-2 px-3">{row.donorRmse}</td>
                        <td className="py-2 px-3">{row.donorRelErrorPct}%</td>
                        <td className="py-2 pl-3">{row.stockMae}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <MohBenchmarkCard />
          <DonorReturnPredictorCard />
          <AndhraPradeshPanel />
        </div>
      )}
    </AppShell>
  )
}