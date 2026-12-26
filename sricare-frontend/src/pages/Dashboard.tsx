import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AppShell from '../components/AppShell'
import { ROLE_LABEL } from '../auth'
import { API_BASE } from '../config'
import {
  BankIcon,
  ChevronRightIcon,
  DropIcon,
  FileIcon,
  HeartIcon,
  StethoscopeIcon,
  ShieldCheckIcon,
  MapIcon,
  UsersIcon,
} from '../components/icons'

interface Action {
  title: string
  desc: string
  to: string
  icon: ReactNode
  badge?: string
  tint?: string
}

const ACTIONS: Record<string, { blurb: string; items: Action[] }> = {
  PATIENT: {
    blurb: 'Find compatible blood quickly, track records, and read lab reports with AI.',
    items: [
      { title: 'Find donors & banks', desc: 'Nearby donors & Andhra Pradesh blood banks on an interactive map.', to: '/patient/dashboard', icon: <MapIcon className="h-7 w-7" /> },
      { title: 'Request blood', desc: 'OptiMatch 6-criteria ranking with XAI explanations and distance toggle.', to: '/request-blood', icon: <DropIcon className="h-7 w-7" /> },
      { title: 'My records', desc: 'Prescriptions, reports and bills added by your hospital.', to: '/my-records', icon: <FileIcon className="h-7 w-7" /> },
    ],
  },
  DONOR: {
    blurb: "Thank you for being someone's lifeline. Accept requests with turn-by-turn road routing.",
    items: [
      { title: 'My dashboard', desc: 'View requests, live OSRM road route, patient details & donor rank.', to: '/donor/dashboard', icon: <HeartIcon className="h-7 w-7" /> },
      { title: 'Requests & road routes', desc: 'Accept requests and navigate with Google Maps-style routing.', to: '/donor/requests', icon: <UsersIcon className="h-7 w-7" /> },
    ],
  },
  HOSPITAL: {
    blurb: 'Look up patients, manage clinical records, and monitor regional blood demand.',
    items: [
      { title: 'Find a patient', desc: 'Search by name or village, then view or add records.', to: '/hospital/search', icon: <StethoscopeIcon className="h-7 w-7" /> },
    ],
  },
  BLOODBANK: {
    blurb: 'Keep stock accurate and anticipate shortages with hybrid demand forecasting.',
    items: [
      { title: 'Inventory dashboard', desc: 'Add or remove units, stale/low alerts & adaptive policy actions.', to: '/bloodbank/dashboard', icon: <BankIcon className="h-7 w-7" /> },
    ],
  },
  ADMIN: {
    blurb: 'Full network oversight: AP blood banks, camps, IEEE benchmarks & privacy analytics.',
    items: [
      { title: 'Admin dashboard', desc: 'Stats, camp approvals, ablation study, DP trade-off & AP network.', to: '/admin/dashboard', icon: <ShieldCheckIcon className="h-7 w-7" /> },
    ],
  },
}

interface QuickCounts {
  donors?: number
  bloodBanks?: number
  totalStockUnits?: number
  bloodRequests?: number
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const email = localStorage.getItem('email') || ''
  const role = localStorage.getItem('role') || ''

  const translatedConfig: Record<string, { blurb: string; items: Action[] }> = {
    PATIENT: {
      blurb: t('dashboard.patient.blurb'),
      items: [
        { title: t('dashboard.patient.findDonors'), desc: t('dashboard.patient.findDonorsDesc'), to: '/patient/dashboard', icon: <MapIcon className="h-7 w-7" /> },
        { title: t('dashboard.patient.requestBlood'), desc: t('dashboard.patient.requestBloodDesc'), to: '/request-blood', icon: <DropIcon className="h-7 w-7" /> },
        { title: t('dashboard.patient.myRecords'), desc: t('dashboard.patient.myRecordsDesc'), to: '/my-records', icon: <FileIcon className="h-7 w-7" /> },
      ],
    },
    DONOR: {
      blurb: t('dashboard.donor.blurb'),
      items: [
        { title: t('dashboard.donor.myDashboard'), desc: t('dashboard.donor.myDashboardDesc'), to: '/donor/dashboard', icon: <HeartIcon className="h-7 w-7" /> },
        { title: t('dashboard.donor.requestsRank'), desc: t('dashboard.donor.requestsRankDesc'), to: '/donor/requests', icon: <UsersIcon className="h-7 w-7" /> },
      ],
    },
    HOSPITAL: {
      blurb: t('dashboard.hospital.blurb'),
      items: [
        { title: t('dashboard.hospital.findPatient'), desc: t('dashboard.hospital.findPatientDesc'), to: '/hospital/search', icon: <StethoscopeIcon className="h-7 w-7" /> },
      ],
    },
    BLOODBANK: {
      blurb: t('dashboard.bloodbank.blurb'),
      items: [
        { title: t('dashboard.bloodbank.inventory'), desc: t('dashboard.bloodbank.inventoryDesc'), to: '/bloodbank/dashboard', icon: <BankIcon className="h-7 w-7" /> },
      ],
    },
    ADMIN: {
      blurb: t('dashboard.admin.blurb'),
      items: [
        { title: t('dashboard.admin.adminDashboard'), desc: t('dashboard.admin.adminDashboardDesc'), to: '/admin/dashboard', icon: <ShieldCheckIcon className="h-7 w-7" /> },
      ],
    },
  }

  const config = translatedConfig[role] ?? ACTIONS[role] ?? { blurb: '', items: [] }
  const name = email.split('@')[0]
  const [counts, setCounts] = useState<QuickCounts | null>(null)

  useEffect(() => {
    fetch(`${API_BASE}/api/ml/data-status`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.demandForecastData?.tableCounts) setCounts(d.demandForecastData.tableCounts)
      })
      .catch(() => {})
  }, [])

  return (
    <AppShell title={t('common.dashboard')} width="xl">
      {/* Polished Hero Banner with Live KPI Strip */}
      <div className="relative mb-7 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 via-brand-800 to-ink p-7 text-white shadow-xl shadow-brand-900/20 sm:p-9">
        <div className="absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/10 blur-xl" />
        <div className="absolute -bottom-20 right-24 h-48 w-48 rounded-full bg-rose-400/15 blur-xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-100">
              {ROLE_LABEL[role] || role} · Andhra Pradesh &amp; Telangana Network
            </span>
            <h2 className="mt-3 text-3xl font-extrabold text-white sm:text-4xl">
              {t('dashboard.welcome')}, {name}
            </h2>
            <p className="mt-2 max-w-xl text-sm text-brand-100/95 sm:text-base">{config.blurb}</p>
          </div>

          {counts && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:shrink-0">
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
                <p className="text-2xl font-extrabold text-white">{counts.donors ?? '—'}</p>
                <p className="text-[11px] text-brand-100">Active donors</p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
                <p className="text-2xl font-extrabold text-white">{counts.bloodBanks ?? '—'}</p>
                <p className="text-[11px] text-brand-100">Blood banks</p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
                <p className="text-2xl font-extrabold text-white">{counts.totalStockUnits ?? '—'}</p>
                <p className="text-[11px] text-brand-100">Units in stock</p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
                <p className="text-2xl font-extrabold text-white">748</p>
                <p className="text-[11px] text-brand-100">UCI ML records</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Action Grid */}
      <p className="section-title">Quick Actions</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {config.items.map((a) => (
          <button
            key={a.to}
            onClick={() => navigate(a.to)}
            className="group card flex items-center gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg hover:shadow-brand-600/10"
          >
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
              {a.icon}
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-base font-bold text-ink">{a.title}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">{a.desc}</span>
            </span>
            <ChevronRightIcon className="h-5 w-5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
          </button>
        ))}

        {/* Available to ALL roles: AI Medical Report Reader */}
        <button
          onClick={() => navigate('/ai-report-chat')}
          className="group card flex items-center gap-4 border-indigo-200/80 bg-gradient-to-br from-white to-indigo-50/50 p-5 text-left transition hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-lg hover:shadow-indigo-600/10"
        >
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-2xl transition group-hover:bg-indigo-600 group-hover:text-white">
            🤖
          </span>
          <span className="flex-1 min-w-0">
            <span className="flex items-center gap-2">
              <span className="text-base font-bold text-ink">AI Report Reader</span>
              <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[9px] font-bold uppercase text-white">New</span>
            </span>
            <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">
              Upload report photos — OCR reading &amp; ChatGPT-style answers.
            </span>
          </span>
          <ChevronRightIcon className="h-5 w-5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
        </button>

        {['ADMIN', 'HOSPITAL', 'BLOODBANK'].includes(role) && (
          <button
            onClick={() => navigate('/demand-prediction')}
            className="group card flex items-center gap-4 border-rose-200/80 bg-gradient-to-br from-white to-rose-50/40 p-5 text-left transition hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-lg hover:shadow-brand-600/10"
          >
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-2xl transition group-hover:bg-brand-600 group-hover:text-white">
              📈
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-base font-bold text-ink">Predictions &amp; AP Network</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">
                XGBoost outlook, 20-year benchmark, UCI donor ML &amp; AP banks.
              </span>
            </span>
            <ChevronRightIcon className="h-5 w-5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
          </button>
        )}
      </div>
    </AppShell>
  )
}
