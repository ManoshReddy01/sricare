import { useCallback, useEffect, useState } from 'react'
import AppShell from '../components/AppShell'
import RouteMap from '../components/RouteMap'
import { API_BASE } from '../config'
import { HeartIcon, MapIcon, PhoneIcon, UserIcon, ClockIcon } from '../components/icons'

const RANK_STYLE: Record<string, { box: string; medal: string; label: string }> = {
  Gold: { box: 'border-yellow-300 bg-gradient-to-br from-yellow-50 to-amber-100', medal: '🥇', label: 'Gold Donor' },
  Silver: { box: 'border-slate-300 bg-gradient-to-br from-slate-50 to-slate-200', medal: '🥈', label: 'Silver Donor' },
  Bronze: { box: 'border-orange-300 bg-gradient-to-br from-orange-50 to-orange-100', medal: '🥉', label: 'Bronze Donor' },
}

interface RequestItem {
  requestId: number
  patientId: number
  patientName: string
  patientPhone: string
  patientLatitude: number
  patientLongitude: number
  donorId: number
  bloodGroup: string
  status: string
  createdAt: string
  distanceKm?: number
}

interface PatientDetail {
  patientId: number
  fullName: string
  gender: string
  dateOfBirth: string
  phone: string
  email: string
  city: string
  pincode: string
  bloodGroup: string
  latitude: number | null
  longitude: number | null
  distanceKm?: number
}

export default function DonorDashboard() {
  const [requests, setRequests] = useState<RequestItem[]>([])
  const donorId = localStorage.getItem('linkedId')
  const [loading, setLoading] = useState(!!donorId)
  const [error, setError] = useState(donorId ? '' : 'No donor profile linked to this account.')
  const [activeRoute, setActiveRoute] = useState<RequestItem | null>(null)
  const [donorLocation, setDonorLocation] = useState<[number, number] | null>(null)
  const [donorRank, setDonorRank] = useState('')
  const [donationCount, setDonationCount] = useState(0)
  const [selectedPatient, setSelectedPatient] = useState<PatientDetail | null>(null)
  const [showPatientDetails, setShowPatientDetails] = useState(false)

  const loadRequests = useCallback(() => {
    if (!donorId) return
    fetch(`${API_BASE}/api/requests/donor/${donorId}`)
      .then((res) => res.json())
      .then((data) => setRequests(data))
      .catch(() => setError('Could not load requests.'))
      .finally(() => setLoading(false))
  }, [donorId])

  useEffect(() => {
    loadRequests()
    navigator.geolocation.getCurrentPosition(
      (pos) => setDonorLocation([pos.coords.latitude, pos.coords.longitude]),
      () => setDonorLocation(null)
    )

    if (donorId) {
      fetch(`${API_BASE}/api/donors/${donorId}`)
        .then((res) => res.json())
        .then((data) => {
          setDonorRank(data.rank)
          setDonationCount(data.donor.donationCount || 0)
        })
        .catch(() => {
          // Non-critical rank fetch
        })
    }
  }, [donorId, loadRequests])

  const respondToRequest = async (requestId: number, status: 'ACCEPTED' | 'DECLINED') => {
    try {
      const res = await fetch(`${API_BASE}/api/requests/${requestId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      if (res.ok && status === 'ACCEPTED') {
        const updated: RequestItem = await res.json()
        setActiveRoute(updated)
      }
      loadRequests()
    } catch (err) {
      console.error('Failed to update request', err)
    }
  }

  const loadPatientDetail = async (patientId: number) => {
    try {
      const res = await fetch(`${API_BASE}/api/patients/${patientId}`)
      if (res.ok) {
        const patient = await res.json()
        setSelectedPatient({ ...patient, distanceKm: activeRoute ? activeRoute.distanceKm : undefined })
        setShowPatientDetails(true)
      }
    } catch {
      // Ignore patient detail fetch errors
    }
  }

  const pending = requests.filter((r) => r.status === 'PENDING')
  const accepted = requests.filter((r) => r.status === 'ACCEPTED')
  const style = RANK_STYLE[donorRank]

  return (
    <AppShell
      title="Your requests"
      subtitle="Patients who need your blood type, nearby. Tap a patient to see their full location details."
      back={{ to: '/dashboard', label: 'Dashboard' }}
      width="xl"
    >
      <div
        className={`mb-6 flex items-center gap-6 rounded-2xl border p-6 ${
          style ? style.box : 'border-slate-200 bg-white'
        }`}
      >
        <div className="text-7xl leading-none">{style ? style.medal : '🩸'}</div>
        <div>
          <p className="text-xl font-extrabold text-ink">{style ? style.label : 'New Donor'}</p>
          <p className="text-sm text-slate-600">
            {donationCount} {donationCount === 1 ? 'donation' : 'donations'} so far
          </p>
          {donorRank !== 'Gold' && (
            <p className="mt-1 text-xs text-slate-500">
              {(donorRank === 'None' || donorRank === '') && donationCount < 2 && `${2 - donationCount} more to reach Bronze`}
              {donorRank === 'Bronze' && '1 more donation to reach Silver'}
              {donorRank === 'Silver' && '1 more donation to reach Gold'}
            </p>
          )}
        </div>
      </div>

      {loading && <p className="text-sm text-slate-400">Loading…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {!loading && !error && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <p className="section-title">Pending ({pending.length})</p>
            <div className="mb-7 flex flex-col gap-3">
              {pending.length === 0 && <p className="text-sm text-slate-400">No pending requests.</p>}
              {pending.map((r) => (
                <div key={r.requestId} className="card p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-ink">{r.patientName}</p>
                      <p className="text-xs text-slate-500">Needs {r.bloodGroup}</p>
                    </div>
                    <span className="rounded-full bg-brand-50 px-3 py-1 text-sm font-bold text-brand-700">
                      {r.bloodGroup}
                    </span>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <button onClick={() => respondToRequest(r.requestId, 'ACCEPTED')} className="btn-primary btn-sm">
                      Accept
                    </button>
                    <button onClick={() => respondToRequest(r.requestId, 'DECLINED')} className="btn-outline btn-sm">
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <p className="section-title">Accepted ({accepted.length})</p>
            <div className="flex flex-col gap-3">
              {accepted.length === 0 && <p className="text-sm text-slate-400">No accepted requests yet.</p>}
              {accepted.map((r) => (
                <div
                  key={r.requestId}
                  onClick={() => { setActiveRoute(r); loadPatientDetail(r.patientId); }}
                  className={`card cursor-pointer p-4 transition ${
                    activeRoute?.requestId === r.requestId ? 'border-brand-400 bg-brand-50/50' : 'hover:border-slate-300'
                  }`}
                >
                  <p className="font-semibold text-ink">{r.patientName}</p>
                  <p className="text-xs text-slate-500">Needs {r.bloodGroup} · tap to view route & patient details</p>
                  {r.patientPhone && (
                    <a
                      href={`tel:${r.patientPhone}`}
                      className="mt-2 inline-block text-xs font-semibold text-brand-700 underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Call patient
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="card relative isolate h-[540px] overflow-hidden">
            <RouteMap
              origin={donorLocation}
              target={
                activeRoute
                  ? {
                      name: activeRoute.patientName,
                      bloodGroup: activeRoute.bloodGroup,
                      latitude: activeRoute.patientLatitude,
                      longitude: activeRoute.patientLongitude,
                      phone: activeRoute.patientPhone,
                    }
                  : null
              }
            />

            {showPatientDetails && selectedPatient && (
              <div className="absolute inset-0 z-[1000] bg-white overflow-y-auto p-4 lg:absolute lg:right-0 lg:top-0 lg:h-full lg:w-[360px] lg:rounded-none">
                <div className="flex items-center justify-between mb-4">
                  <p className="font-semibold text-ink">Patient Details</p>
                  <button onClick={() => { setShowPatientDetails(false); setSelectedPatient(null); }} className="text-slate-400 hover:text-ink">×</button>
                </div>
                <div className="space-y-3 text-sm">
                  <div className="flex items-center gap-2">
                    <PhoneIcon className="h-4 w-4 text-brand-600" />
                    <a href={`tel:${selectedPatient.phone}`} className="font-semibold text-brand-700 underline">{selectedPatient.phone}</a>
                  </div>
                  <div className="flex items-center gap-2">
                    <UserIcon className="h-4 w-4 text-slate-400" />
                    <span>{selectedPatient.fullName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <HeartIcon className="h-4 w-4 text-red-500" />
                    <span>{selectedPatient.bloodGroup}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapIcon className="h-4 w-4 text-slate-400" />
                    <span>{selectedPatient.city} {selectedPatient.pincode}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <UserIcon className="h-4 w-4 text-slate-400" />
                    <span>{selectedPatient.gender || '—'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapIcon className="h-4 w-4 text-slate-400" />
                    <span>{selectedPatient.distanceKm ? selectedPatient.distanceKm.toFixed(1) + ' km away' : 'Distance unknown'}</span>
                  </div>
                  {selectedPatient.dateOfBirth && (
                    <div className="flex items-center gap-2">
                      <ClockIcon className="h-4 w-4 text-slate-400" />
                      <span>DOB: {selectedPatient.dateOfBirth}</span>
                    </div>
                  )}
                  {selectedPatient.latitude && selectedPatient.longitude && (
                    <div className="mt-2 p-3 rounded-xl bg-slate-50 text-xs text-slate-600">
                      <div className="font-semibold text-slate-700">Exact Location</div>
                      <div>Lat: {selectedPatient.latitude.toFixed(6)}</div>
                      <div>Lng: {selectedPatient.longitude.toFixed(6)}</div>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${selectedPatient.latitude},${selectedPatient.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-block text-xs font-semibold text-brand-700 underline"
                      >
                        Open in Google Maps
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  )
}