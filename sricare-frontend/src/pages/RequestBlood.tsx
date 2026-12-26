import { useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import AppShell from '../components/AppShell'
import XaiPanel from '../components/XaiPanel'
import { BLOOD_GROUPS } from '../constants'
import { BankIcon, PinIcon } from '../components/icons'
import { API_BASE } from '../config'

function createDotIcon(color: string, size = 22) {
  return L.divIcon({
    className: '',
    html: `<div style="width:${size}px;height:${size}px;background:${color};border:3px solid white;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  })
}

const patientIcon = createDotIcon('#dc2626', 24)
const donorIcon = createDotIcon('#2563eb', 20)
const bankIcon = createDotIcon('#059669', 20)

function RankBadge({ rank }: { rank?: string }) {
  if (!rank || rank === 'None') return null
  const styles: Record<string, string> = {
    Gold: 'bg-yellow-100 text-yellow-700',
    Silver: 'bg-slate-200 text-slate-700',
    Bronze: 'bg-orange-100 text-orange-700',
  }
  const medals: Record<string, string> = { Gold: '🥇', Silver: '🥈', Bronze: '🥉' }
  return (
    <span className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold ${styles[rank]}`}>
      {medals[rank]} {rank}
    </span>
  )
}

interface MatchResult {
  type: string
  id: number
  name: string
  bloodGroup: string
  compatibilityType?: string
  city: string
  phone: string
  distanceKm: number
  unitsAvailable: number | null
  lastDonationDate: string | null
  latitude?: number
  longitude?: number
  rank?: string
  matchScore?: number
  responseLikelihood?: number
  explanation?: string
  contributions?: Record<string, number>
}

export default function RequestBlood() {
  const [bloodGroup, setBloodGroup] = useState('O-')
  const [matchMode, setMatchMode] = useState<'optimatch' | 'baseline'>('optimatch')
  const [urgency, setUrgency] = useState<'routine' | 'urgent' | 'emergency'>('urgent')
  const [searchTimeMs, setSearchTimeMs] = useState<number | null>(null)
  const [expandedXai, setExpandedXai] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<MatchResult[]>([])
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null)
  const [selectedMatch, setSelectedMatch] = useState<MatchResult | null>(null)
  const [sendingTo, setSendingTo] = useState<number | null>(null)
  const [requestedIds, setRequestedIds] = useState<number[]>([])

  const handleSearch = () => {
    setLoading(true)
    setError('')
    setSearched(true)
    setSelectedMatch(null)
    setExpandedXai(null)

    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.')
      setLoading(false)
      return
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords
        setUserLocation([latitude, longitude])
        try {
          if (matchMode === 'optimatch') {
            const response = await fetch(
              `${API_BASE}/api/ml/match/optimized?bloodGroup=${encodeURIComponent(bloodGroup)}&latitude=${latitude}&longitude=${longitude}&urgency=${urgency}&maxDistanceKm=500`
            )
            if (response.ok) {
              const payload = await response.json()
              setResults(payload.matches || [])
              setSearchTimeMs(payload.searchTimeMs ?? null)
            } else {
              setError('Could not fetch optimized matches. Please try again.')
            }
          } else {
            const t0 = performance.now()
            const response = await fetch(
              `${API_BASE}/api/match?bloodGroup=${encodeURIComponent(bloodGroup)}&latitude=${latitude}&longitude=${longitude}`
            )
            if (response.ok) {
              setResults(await response.json())
              setSearchTimeMs(Math.round((performance.now() - t0) * 10) / 10)
            } else {
              setError('Could not fetch matches. Please try again.')
            }
          }
        } catch {
          setError('Could not connect to the server. Is the backend running?')
        } finally {
          setLoading(false)
        }
      },
      () => {
        setError('Location access denied. Please enable location and try again.')
        setLoading(false)
      }
    )
  }

  const sendRequestToDonor = async (donor: MatchResult) => {
    setSendingTo(donor.id)
    const patientId = localStorage.getItem('linkedId')
    const patientName = localStorage.getItem('email')
    try {
      const response = await fetch(`${API_BASE}/api/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: patientId ? parseInt(patientId) : null,
          patientName: patientName,
          patientPhone: '',
          patientLatitude: userLocation ? userLocation[0] : null,
          patientLongitude: userLocation ? userLocation[1] : null,
          donorId: donor.id,
          bloodGroup: bloodGroup,
        }),
      })
      if (response.ok) {
        setRequestedIds([...requestedIds, donor.id])
      }
    } catch (err) {
      console.error('Failed to send request', err)
    } finally {
      setSendingTo(null)
    }
  }

  const banks = results.filter((r) => r.type === 'BLOOD_BANK')
  const donors = results.filter((r) => r.type === 'DONOR')

  return (
    <AppShell
      title="Request blood"
      subtitle="Choose the blood group you need. We use your location to find the nearest banks and donors."
      back={{ to: '/dashboard', label: 'Dashboard' }}
      width="xl"
    >
      <div className="card mb-6 p-5 sm:p-6">
        <p className="section-title">Blood group needed</p>
        <div className="mb-5 grid grid-cols-4 gap-2 sm:grid-cols-8">
          {BLOOD_GROUPS.map((g) => (
            <button
              key={g}
              onClick={() => setBloodGroup(g)}
              className={`rounded-xl border py-2.5 text-sm font-bold transition ${
                bloodGroup === g
                  ? 'border-brand-600 bg-brand-600 text-white shadow-md shadow-brand-600/25'
                  : 'border-slate-200 bg-white text-ink hover:border-brand-300'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex rounded-full bg-slate-100 p-1 text-xs">
            <button
              onClick={() => setMatchMode('optimatch')}
              className={`rounded-full px-3 py-1.5 font-semibold transition ${
                matchMode === 'optimatch' ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              OptiMatch + XAI (Smart)
            </button>
            <button
              onClick={() => setMatchMode('baseline')}
              className={`rounded-full px-3 py-1.5 font-semibold transition ${
                matchMode === 'baseline' ? 'bg-white text-ink shadow-sm' : 'text-slate-600'
              }`}
            >
              Distance Only (Baseline)
            </button>
          </div>

          {matchMode === 'optimatch' && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">Urgency:</span>
              {(['routine', 'urgent', 'emergency'] as const).map((u) => (
                <button
                  key={u}
                  onClick={() => setUrgency(u)}
                  className={`rounded-full border px-2.5 py-1 font-semibold capitalize transition ${
                    urgency === u
                      ? 'border-brand-600 bg-brand-50 text-brand-700'
                      : 'border-slate-200 bg-white text-slate-500'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <PinIcon className="h-5 w-5 text-brand-600" />
            {searchTimeMs !== null
              ? `Found ${results.length} matches in ${searchTimeMs} ms (${matchMode === 'optimatch' ? '6-criteria OptiMatch + XAI' : 'distance-only baseline'}).`
              : 'We will ask your browser for your current location.'}
          </p>
          <button onClick={handleSearch} disabled={loading} className="btn-primary">
            {loading ? 'Locating…' : searched ? 'Search again' : 'Find matches'}
          </button>
        </div>
      </div>

      {error && (
        <p className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      {searched && !loading && !error && userLocation && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <p className="section-title">Blood banks ({banks.length})</p>
            <div className="mb-7 flex flex-col gap-3">
              {banks.length === 0 && <p className="text-sm text-slate-400">No blood banks found with stock.</p>}
              {banks.map((b) => {
                const key = `bank-${b.id}-${b.bloodGroup}`
                return (
                <div
                  key={key}
                  onClick={() => setSelectedMatch(b)}
                  className={`card cursor-pointer p-4 transition ${
                    selectedMatch?.id === b.id && selectedMatch.type === 'BLOOD_BANK'
                      ? 'border-brand-400 bg-brand-50/50'
                      : 'hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                        <BankIcon className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="font-semibold text-ink">
                          {b.name}{' '}
                          <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                            {b.bloodGroup}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">
                          {b.distanceKm} km · {b.unitsAvailable} units available
                          {b.matchScore !== undefined && ` · Score ${b.matchScore.toFixed(1)}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      {b.contributions && (
                        <button
                          onClick={() => setExpandedXai(expandedXai === key ? null : key)}
                          className="btn-outline btn-sm"
                        >
                          {expandedXai === key ? 'Hide AI' : 'Why?'}
                        </button>
                      )}
                      <a href={`tel:${b.phone}`} className="btn-primary btn-sm">
                        Call
                      </a>
                    </div>
                  </div>
                  {expandedXai === key && (
                    <XaiPanel
                      score={b.matchScore}
                      compatibilityType={b.compatibilityType}
                      responseLikelihood={b.responseLikelihood}
                      explanation={b.explanation}
                      contributions={b.contributions}
                    />
                  )}
                </div>
                )
              })}
            </div>

            <p className="section-title">Donors ({donors.length})</p>
            <div className="flex flex-col gap-3">
              {donors.length === 0 && <p className="text-sm text-slate-400">No available donors found.</p>}
              {donors.map((d, idx) => {
                const key = `donor-${d.id}`
                return (
                <div
                  key={key}
                  onClick={() => setSelectedMatch(d)}
                  className={`card cursor-pointer p-4 transition ${
                    selectedMatch?.id === d.id && selectedMatch.type === 'DONOR'
                      ? 'border-brand-400 bg-brand-50/50'
                      : 'hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-600">
                        {d.name.charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <p className="font-semibold text-ink">
                          {d.name}
                          {idx === 0 && (
                            <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              Best match
                            </span>
                          )}
                          <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                            {d.bloodGroup}
                          </span>
                          <RankBadge rank={d.rank} />
                        </p>
                        <p className="text-xs text-slate-500">
                          {d.distanceKm} km · last donated {d.lastDonationDate ?? 'never'}
                          {d.matchScore !== undefined && ` · Score ${d.matchScore.toFixed(1)}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                      {d.contributions && (
                        <button
                          onClick={() => setExpandedXai(expandedXai === key ? null : key)}
                          className="btn-outline btn-sm"
                        >
                          {expandedXai === key ? 'Hide AI' : 'Why?'}
                        </button>
                      )}
                      <a href={`tel:${d.phone}`} className="btn-outline btn-sm">
                        Call
                      </a>
                      <button
                        onClick={() => sendRequestToDonor(d)}
                        disabled={sendingTo === d.id || requestedIds.includes(d.id)}
                        className="btn-primary btn-sm"
                      >
                        {sendingTo === d.id ? 'Sending…' : requestedIds.includes(d.id) ? 'Requested' : 'Send request'}
                      </button>
                    </div>
                  </div>
                  {expandedXai === key && (
                    <XaiPanel
                      score={d.matchScore}
                      compatibilityType={d.compatibilityType}
                      responseLikelihood={d.responseLikelihood}
                      explanation={d.explanation}
                      contributions={d.contributions}
                    />
                  )}
                </div>
                )
              })}
            </div>
          </div>

          <div className="card relative isolate h-[520px] overflow-hidden">
            <div className="absolute right-3 top-3 z-[1000] flex flex-col gap-1.5 rounded-xl bg-white px-3 py-2 text-xs shadow">
              <div className="flex items-center gap-2"><span className="inline-block h-2.5 w-2.5 rounded-full bg-red-600" /> You</div>
              <div className="flex items-center gap-2"><span className="inline-block h-2.5 w-2.5 rounded-full bg-blue-600" /> Donor</div>
              <div className="flex items-center gap-2"><span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-600" /> Blood bank</div>
            </div>
            <MapContainer center={userLocation} zoom={12} style={{ height: '100%', width: '100%' }}>
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution="&copy; OpenStreetMap contributors"
              />
              <Marker position={userLocation} icon={patientIcon}>
                <Popup>You are here</Popup>
              </Marker>

              {results.map((r) =>
                r.latitude && r.longitude ? (
                  <Marker
                    key={`${r.type}-${r.id}`}
                    position={[r.latitude, r.longitude]}
                    icon={r.type === 'BLOOD_BANK' ? bankIcon : donorIcon}
                    eventHandlers={{ click: () => setSelectedMatch(r) }}
                  >
                    <Popup>
                      <b>{r.name}</b>
                      <br />
                      {r.type === 'BLOOD_BANK' ? 'Blood bank' : 'Donor'} · {r.distanceKm} km away
                    </Popup>
                  </Marker>
                ) : null
              )}

              {selectedMatch && selectedMatch.latitude && selectedMatch.longitude && (
                <Polyline
                  positions={[userLocation, [selectedMatch.latitude, selectedMatch.longitude]]}
                  pathOptions={{ color: '#dc2626', dashArray: '6 8', weight: 3 }}
                />
              )}
            </MapContainer>
          </div>
        </div>
      )}
    </AppShell>
  )
}
