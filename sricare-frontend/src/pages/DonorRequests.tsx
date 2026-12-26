import { useEffect, useState } from 'react'
import AppShell from '../components/AppShell'
import RouteMap from '../components/RouteMap'
import { API_BASE } from '../config'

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
}

const RANK_STYLE: Record<string, { box: string; medal: string; label: string }> = {
  Gold: { box: 'border-yellow-300 bg-gradient-to-br from-yellow-50 to-amber-100', medal: '🥇', label: 'Gold Donor' },
  Silver: { box: 'border-slate-300 bg-gradient-to-br from-slate-50 to-slate-200', medal: '🥈', label: 'Silver Donor' },
  Bronze: { box: 'border-orange-300 bg-gradient-to-br from-orange-50 to-orange-100', medal: '🥉', label: 'Bronze Donor' },
}

export default function DonorRequests() {
  const [requests, setRequests] = useState<RequestItem[]>([])
  const donorId = localStorage.getItem('linkedId')
  const [loading, setLoading] = useState(!!donorId)
  const [error, setError] = useState(donorId ? '' : 'No donor profile linked to this account.')
  const [activeRoute, setActiveRoute] = useState<RequestItem | null>(null)
  const [donorLocation, setDonorLocation] = useState<[number, number] | null>(null)
  const [donorRank, setDonorRank] = useState('')
  const [donationCount, setDonationCount] = useState(0)

  const loadRequests = () => {
    if (!donorId) return
    fetch(`${API_BASE}/api/requests/donor/${donorId}`)
      .then((res) => res.json())
      .then((data) => setRequests(data))
      .catch(() => setError('Could not load requests.'))
      .finally(() => setLoading(false))
  }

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
        .catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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

  const pending = requests.filter((r) => r.status === 'PENDING')
  const accepted = requests.filter((r) => r.status === 'ACCEPTED')
  const style = RANK_STYLE[donorRank]

  return (
    <AppShell
      title="Requests"
      subtitle="Patients who need your blood type, nearby."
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
                  onClick={() => setActiveRoute(r)}
                  className={`card cursor-pointer p-4 transition ${
                    activeRoute?.requestId === r.requestId ? 'border-brand-400 bg-brand-50/50' : 'hover:border-slate-300'
                  }`}
                >
                  <p className="font-semibold text-ink">{r.patientName}</p>
                  <p className="text-xs text-slate-500">Needs {r.bloodGroup} · tap to view the route</p>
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

          <div className="card isolate h-[540px] overflow-hidden">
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
          </div>
        </div>
      )}
    </AppShell>
  )
}
