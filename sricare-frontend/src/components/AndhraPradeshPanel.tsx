import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { API_BASE } from '../config'

interface ApBank {
  name: string
  category: string
  district: string
  city: string
  address: string
  pincode: string | number
  phone: string
  latitude: number
  longitude: number
  license_id: string
  source: string
}

interface ApDistrict {
  district: string
  registered_blood_units_eraktkosh: number
  region: string
}

interface ApSummary {
  state: string
  source: string
  verifiedDirectoryBanks?: number
  districtCount?: number
  totalRegisteredUnitsSnapshot?: number
  bloodBanks?: ApBank[]
  districts?: ApDistrict[]
  note?: string
}

const CAT_STYLE: Record<string, string> = {
  Government: 'bg-blue-100 text-blue-800',
  'Red Cross': 'bg-rose-100 text-rose-700',
  Charitable: 'bg-emerald-100 text-emerald-700',
}

export default function AndhraPradeshPanel() {
  const { t } = useTranslation()
  const [data, setData] = useState<ApSummary | null>(null)
  const [search, setSearch] = useState('')
  const [districtFilter, setDistrictFilter] = useState('ALL')

  useEffect(() => {
    let active = true
    fetch(`${API_BASE}/api/ml/ap/summary`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setData(d)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const banks = useMemo(() => {
    const list = data?.bloodBanks ?? []
    return list.filter((b) => {
      const okDist = districtFilter === 'ALL' || b.district === districtFilter
      const q = search.trim().toLowerCase()
      const okQ =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        b.district.toLowerCase().includes(q)
      return okDist && okQ
    })
  }, [data, districtFilter, search])

  const uniqueDistricts = useMemo(() => {
    return Array.from(new Set((data?.bloodBanks ?? []).map((b) => b.district))).sort()
  }, [data])

  const topDistricts = useMemo(() => {
    return [...(data?.districts ?? [])]
      .sort((a, b) => b.registered_blood_units_eraktkosh - a.registered_blood_units_eraktkosh)
      .slice(0, 12)
  }, [data])

  const maxCount = Math.max(1, ...topDistricts.map((d) => d.registered_blood_units_eraktkosh))

  if (!data) return null

  return (
    <div className="space-y-6">
      <div className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="section-title mb-0">{t('analytics.apTitle')}</p>
            <p className="text-xs text-slate-500">
              Source: {data.source} · {data.districtCount ?? 28} districts · ~{data.totalRegisteredUnitsSnapshot ?? 397} registered blood units/centres
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold text-emerald-800">
            Local AP Data Active
          </span>
        </div>

        {/* Top 12 AP Districts Bar Chart */}
        {topDistricts.length > 0 && (
          <div className="mb-6 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Top Andhra Pradesh Districts by Registered eRaktKosh Blood Units
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {topDistricts.map((d) => {
                const pct = Math.round((d.registered_blood_units_eraktkosh / maxCount) * 100)
                return (
                  <div key={d.district} className="flex items-center gap-2.5 text-xs">
                    <span className="w-36 shrink-0 truncate font-medium text-ink" title={d.district}>
                      {d.district}
                    </span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-brand-500 to-rose-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-7 shrink-0 text-right font-bold text-brand-700">
                      {d.registered_blood_units_eraktkosh}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Filterable Verified AP Directory */}
        {data.bloodBanks && data.bloodBanks.length > 0 && (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('analytics.apSearchPlaceholder')}
                className="input max-w-xs rounded-full py-1.5 text-xs"
              />
              <select
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink"
              >
                <option value="ALL">All AP Districts ({data.bloodBanks.length})</option>
                {uniqueDistricts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {banks.map((b) => (
                <div
                  key={b.license_id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-300 hover:shadow-md"
                >
                  <div>
                    <div className="mb-1 flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-ink">{b.name}</p>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          CAT_STYLE[b.category] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {b.category}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-brand-700">
                      {b.city}, {b.district} District · {b.pincode}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">{b.address}</p>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                    <a href={`tel:${b.phone}`} className="font-semibold text-ink hover:text-brand-700">
                      📞 {b.phone}
                    </a>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${b.latitude},${b.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      Navigate ↗
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        {data.note && <p className="mt-3 text-[11px] text-slate-500">{data.note}</p>}
      </div>
    </div>
  )
}
