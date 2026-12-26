import { useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import AppShell from '../components/AppShell'
import { API_BASE } from '../config'
import { HeartIcon, MapIcon, MedalIcon, PhoneIcon, UserIcon, PinIcon } from '../components/icons'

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

const RANK_STYLE: Record<string, { box: string; medal: string; label: string; chip: string }> = {
  Gold: { box: 'border-yellow-300 bg-gradient-to-br from-yellow-50 to-amber-100', medal: '🥇', label: 'Gold Donor', chip: 'bg-yellow-100 text-yellow-700' },
  Silver: { box: 'border-slate-300 bg-gradient-to-br from-slate-50 to-slate-200', medal: '🥈', label: 'Silver Donor', chip: 'bg-slate-200 text-slate-700' },
  Bronze: { box: 'border-orange-300 bg-gradient-to-br from-orange-50 to-orange-100', medal: '🥉', label: 'Bronze Donor', chip: 'bg-orange-100 text-orange-700' },
  None: { box: 'border-slate-200 bg-white', medal: '🩸', label: 'New Donor', chip: 'bg-slate-100 text-slate-600' },
}

interface DonorDetail {
  donorId: number
  fullName: string
  gender: string
  dateOfBirth: string
  bloodGroup: string
  weightKg: number | null
  phone: string
  email: string
  city: string
  pincode: string
  address: string | null
  latitude: number | null
  longitude: number | null
  lastDonationDate: string | null
  isAvailable: boolean | null
  hasChronicCondition: boolean | null
  donationCount: number | null
  rank: string
  distanceKm?: number
}

interface MatchResult {
  type: string
  id: number
  name: string
  bloodGroup: string
  city: string
  phone: string
  distanceKm: number
  unitsAvailable: number | null
  lastDonationDate: string | null
  latitude?: number
  longitude?: number
  rank?: string
}

export default function PatientDashboard() {
  const [bloodGroup, setBloodGroup] = useState('O-')
  const [loading, setLoading] = useState(false)
  const [donors, setDonors] = useState<DonorDetail[]>([])
  const [banks, setBanks] = useState<MatchResult[]>([])
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null)
  const [selectedDonor, setSelectedDonor] = useState<DonorDetail | null>(null)
  const [showDetails, setShowDetails] = useState(false)

  const handleSearch = () => {
    setLoading(true)
    setError('')
    setSearched(true)
    setSelectedDonor(null)
    setShowDetails(false)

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
          const response = await fetch(
            `${API_BASE}/api/match?bloodGroup=${encodeURIComponent(bloodGroup)}&latitude=${latitude}&longitude=${longitude}`
          )
          if (response.ok) {
            const results: MatchResult[] = await response.json()
            const donorResults = results.filter(r => r.type === 'DONOR')
            const bankResults = results.filter(r => r.type === 'BLOOD_BANK')
            setBanks(bankResults)
            // Fetch full donor details for each
            const detailedDonors: DonorDetail[] = []
            for (const d of donorResults) {
              try {
                const res = await fetch(`${API_BASE}/api/donors/${d.id}`)
                if (res.ok) {
                  const data = await res.json()
                  detailedDonors.push({
                    ...data.donor,
                    rank: data.rank,
                    distanceKm: d.distanceKm
                  })
                }
              } catch {
                // Skip individual donor detail fetch failures
              }
            }
            setDonors(detailedDonors)
          } else {
            setError('Could not fetch matches. Please try again.')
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

  const handleMapDonor = (donor: DonorDetail) => {
    setSelectedDonor(donor)
    setShowDetails(true)
  }

  const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']

  return (
    <AppShell
      title="Find donors & blood banks"
      subtitle="Choose the blood group you need. We use your location to find the nearest donors (with full details, rank, phone) and blood banks."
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
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <PinIcon className="h-5 w-5 text-brand-600" />
            We will ask your browser for your current location.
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
            <p className="section-title">Donors ({donors.length})</p>
            <div className="mb-7 flex flex-col gap-3">
              {donors.length === 0 && (
                <p className="text-sm text-slate-400">No available donors found.</p>
              )}
              {donors.map((d, idx) => {
                const rankStyle = RANK_STYLE[d.rank] || RANK_STYLE.None
                return (
                  <div
                    key={d.donorId}
                    onClick={() => handleMapDonor(d)}
                    className={`card cursor-pointer p-4 transition ${
                      selectedDonor?.donorId === d.donorId ? 'border-brand-400 bg-brand-50/50' : 'hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-600">
                          {d.fullName.charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-ink truncate">{d.fullName}</p>
                            {idx === 0 && (
                              <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                Best match
                              </span>
                            )}
                            <span className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${rankStyle.chip}`}>
                              {rankStyle.medal} {rankStyle.label}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500 flex items-center gap-1">
                            <MapIcon className="h-3.5 w-3.5" /> {d.distanceKm ? d.distanceKm.toFixed(1) + ' km' : 'Distance unknown'}
                            {' · '}
                            {d.city}
                            {' · '}
                            {d.bloodGroup}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600 border-t border-slate-100 pt-3">
                      <div className="flex items-center gap-1.5">
                        <PhoneIcon className="h-3.5 w-3.5 text-brand-600" />
                        <a href={`tel:${d.phone}`} className="font-semibold text-brand-700 hover:underline">{d.phone}</a>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <UserIcon className="h-3.5 w-3.5 text-slate-400" />
                        <span>{d.gender || '—'}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <HeartIcon className="h-3.5 w-3.5 text-red-500" />
                        <span>{d.weightKg ? d.weightKg + ' kg' : '—'}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MedalIcon className="h-3.5 w-3.5 text-amber-600" />
                        <span>{d.donationCount || 0} donations</span>
                      </div>
                      <div className="col-span-2 flex items-center gap-1.5">
                        <PinIcon className="h-3.5 w-3.5 text-slate-400" />
                        <span>{d.address || ''} {d.city} {d.pincode}</span>
                      </div>
                    </div>

                    {d.lastDonationDate && (
                      <p className="mt-2 text-xs text-slate-500">
                        Last donated: {d.lastDonationDate}
                        {d.isAvailable === false && ' · Currently unavailable'}
                        {d.hasChronicCondition && ' · Has chronic condition'}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>

            <p className="section-title">Blood banks ({banks.length})</p>
            <div className="flex flex-col gap-3">
              {banks.length === 0 && <p className="text-sm text-slate-400">No blood banks found with stock.</p>}
              {banks.map((b) => (
                <div
                  key={`bank-${b.id}`}
                  className="card flex items-center justify-between gap-3 p-4 hover:border-slate-300"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                      <MapIcon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-semibold text-ink">{b.name}</p>
                      <p className="text-xs text-slate-500">
                        {b.distanceKm} km · {b.unitsAvailable} units available · {b.city}
                      </p>
                    </div>
                  </div>
                  <a href={`tel:${b.phone}`} className="btn-primary btn-sm">Call</a>
                </div>
              ))}
            </div>
          </div>

          <div className="card relative isolate h-[600px] overflow-hidden">
            {userLocation && (
              <MapContainer center={userLocation} zoom={12} style={{ height: '100%', width: '100%' }}>
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution="&copy; OpenStreetMap contributors"
                />
                <Marker position={userLocation} icon={patientIcon}>
                  <Popup>You are here</Popup>
                </Marker>

                {donors.map((d) =>
                  d.latitude && d.longitude ? (
                    <Marker
                      key={`donor-${d.donorId}`}
                      position={[d.latitude, d.longitude]}
                      icon={donorIcon}
                      eventHandlers={{ click: () => handleMapDonor(d) }}
                    >
                      <Popup>
                        <b>{d.fullName}</b><br />
                        Donor · {d.bloodGroup} · {d.distanceKm?.toFixed(1) || '?'} km
                      </Popup>
                    </Marker>
                  ) : null
                )}

                {banks.map((b) =>
                  b.latitude && b.longitude ? (
                    <Marker
                      key={`bank-${b.id}`}
                      position={[b.latitude, b.longitude]}
                      icon={bankIcon}
                    >
                      <Popup>
                        <b>{b.name}</b><br />
                        Blood bank · {b.distanceKm} km · {b.unitsAvailable} units
                      </Popup>
                    </Marker>
                  ) : null
                )}

                {selectedDonor && selectedDonor.latitude && selectedDonor.longitude && (
                  <>
                    <Polyline
                      positions={[userLocation, [selectedDonor.latitude, selectedDonor.longitude]]}
                      pathOptions={{ color: '#dc2626', dashArray: '6 8', weight: 3 }}
                    />
                  </>
                )}
              </MapContainer>
            )}

            {showDetails && selectedDonor && (
              <div className="absolute inset-0 z-[1000] bg-white overflow-y-auto p-4 lg:absolute lg:right-0 lg:top-0 lg:h-full lg:w-[360px] lg:rounded-none">
                <div className="flex items-center justify-between mb-4">
                  <p className="font-semibold text-ink">Donor Details</p>
                  <button onClick={() => { setShowDetails(false); setSelectedDonor(null); }} className="text-slate-400 hover:text-ink">×</button>
                </div>
                <div className="space-y-3 text-sm">
                  <div className="flex items-center gap-2">
                    <PhoneIcon className="h-4 w-4 text-brand-600" />
                    <a href={`tel:${selectedDonor.phone}`} className="font-semibold text-brand-700 underline">{selectedDonor.phone}</a>
                  </div>
                  <div className="flex items-center gap-2">
                    <UserIcon className="h-4 w-4 text-slate-400" />
                    <span>{selectedDonor.fullName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <HeartIcon className="h-4 w-4 text-red-500" />
                    <span>{selectedDonor.bloodGroup}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MedalIcon className="h-4 w-4 text-amber-600" />
                    <span>{selectedDonor.donationCount || 0} donations</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapIcon className="h-4 w-4 text-slate-400" />
                    <span>{selectedDonor.city} {selectedDonor.pincode}</span>
                  </div>
                  {selectedDonor.lastDonationDate && (
                    <div className="flex items-center gap-2">
                      <MapIcon className="h-4 w-4 text-slate-400" />
                      <span>Last: {selectedDonor.lastDonationDate}</span>
                    </div>
                  )}
                  <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    {selectedDonor.isAvailable === false && '⚠ Currently unavailable · '}
                    {selectedDonor.hasChronicCondition && '⚠ Has chronic condition'}
                  </div>
                </div>
              </div>
            )}

            {!userLocation && (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                Search to see the map
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  )
}