import { useEffect, useRef, useState } from 'react'
import { API_BASE } from '../config'
import { CalendarIcon, ClockIcon, MapPinIcon, DropIcon, UserIcon, ShareIcon, ForwardIcon } from './icons'

interface DonationCamp {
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

export default function DonationCampNotifications() {
  const [camps, setCamps] = useState<DonationCamp[]>([])
  const [loading, setLoading] = useState(true)
  const containerRef = useRef<HTMLDivElement>(null)
  const posRef = useRef(0)
  const [paused, setPaused] = useState(false)
  const [showFull, setShowFull] = useState<DonationCamp | null>(null)
  const [showPostForm, setShowPostForm] = useState(false)
  const [posting, setPosting] = useState(false)
  const [postMsg, setPostMsg] = useState('')
  const [campForm, setCampForm] = useState({
    title: '',
    description: '',
    date: '',
    time: '09:00-15:00',
    venue: '',
    city: 'Hyderabad',
    address: '',
    phone: '',
    contactPerson: '',
    bloodGroupsNeeded: 'O+,O-,A+,B+',
  })

  useEffect(() => {
    fetch(`${API_BASE}/api/camps/approved`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data: DonationCamp[]) => {
        if (Array.isArray(data)) {
          setCamps(data.filter((c) => c.isActive !== false))
        }
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  // Smooth auto-scroll animation using float accumulator (works reliably on Windows HiDPI)
  useEffect(() => {
    if (paused || camps.length <= 1 || !containerRef.current) return
    const container = containerRef.current
    posRef.current = container.scrollLeft
    let animationId: number

    const scroll = () => {
      const maxScroll = container.scrollWidth - container.clientWidth
      if (maxScroll > 0) {
        posRef.current += 0.6
        if (posRef.current >= maxScroll - 1) {
          posRef.current = 0
        }
        container.scrollLeft = posRef.current
      }
      animationId = requestAnimationFrame(scroll)
    }

    animationId = requestAnimationFrame(scroll)
    return () => cancelAnimationFrame(animationId)
  }, [paused, camps.length])

  const submitCamp = async (e: React.FormEvent) => {
    e.preventDefault()
    setPosting(true)
    setPostMsg('')
    const linkedId = localStorage.getItem('linkedId')
    const role = localStorage.getItem('role') || 'USER'
    try {
      const res = await fetch(`${API_BASE}/api/camps`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...campForm,
          postedBy: linkedId ? parseInt(linkedId, 10) : null,
          postedByRole: role,
        }),
      })
      if (!res.ok) {
        setPostMsg((await res.text()) || 'Could not submit camp.')
        return
      }
      setPostMsg('Camp submitted! It will appear here once approved by Admin.')
      setCampForm({
        title: '',
        description: '',
        date: '',
        time: '09:00-15:00',
        venue: '',
        city: 'Hyderabad',
        address: '',
        phone: '',
        contactPerson: '',
        bloodGroupsNeeded: 'O+,O-,A+,B+',
      })
    } catch {
      setPostMsg('Could not connect to server.')
    } finally {
      setPosting(false)
    }
  }

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr)
    return isNaN(d.getTime())
      ? dateStr
      : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
  }

  if (loading) return (
    <div className="mb-6 h-24 animate-pulse rounded-xl bg-slate-100" />
  )

  return (
    <div className="mb-6">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-brand-600 animate-pulse" />
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">
            Upcoming Blood Donation Camps ({camps.length})
          </p>
        </div>
        <button
          onClick={() => { setShowPostForm(true); setPostMsg('') }}
          className="rounded-full border border-brand-200 bg-white px-3 py-1 text-xs font-semibold text-brand-700 transition hover:bg-brand-50"
        >
          + Post camp
        </button>
      </div>

      {camps.length === 0 ? (
        <div className="card p-4 text-sm text-slate-500">
          No approved camps right now. Click <b>+ Post camp</b> to submit one for admin approval.
        </div>
      ) : (
      <div
        ref={containerRef}
        className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => {
          if (containerRef.current) posRef.current = containerRef.current.scrollLeft
          setPaused(false)
        }}
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
        role="region"
        aria-label="Upcoming donation camps"
      >
        {camps.map((camp) => (
          <button
            key={camp.campId}
            onClick={() => setShowFull(camp)}
            className="flex-shrink-0 w-[320px] lg:w-[360px] card p-4 relative group"
            style={{ minWidth: '320px' }}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <DropIcon className="h-6 w-6" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-ink truncate">{camp.title}</p>
                <p className="mt-1 text-xs text-slate-500 flex items-center gap-1">
                  <CalendarIcon className="h-3.5 w-3.5" /> {formatDate(camp.date)}
                </p>
                <p className="text-xs text-slate-500 flex items-center gap-1">
                  <ClockIcon className="h-3.5 w-3.5" /> {camp.time}
                </p>
                <p className="text-xs text-slate-500 flex items-center gap-1 truncate">
                  <MapPinIcon className="h-3.5 w-3.5" /> {camp.venue}, {camp.city}
                </p>
                <p className="mt-2 text-xs text-brand-700 flex items-center gap-1">
                  <DropIcon className="h-3.5 w-3.5" /> Needed: {camp.bloodGroupsNeeded}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[10px] font-semibold text-brand-600 bg-brand-50 px-2 py-0.5 rounded">
                {camp.postedByRole === 'ADMIN' ? 'Official' : 'Community'}
              </span>
              <span className="text-[11px] text-slate-400">Tap for details</span>
            </div>
          </button>
        ))}
      </div>
      )}

      {/* Post new camp modal */}
      {showPostForm && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/50 p-4" onClick={() => setShowPostForm(false)}>
          <form
            onSubmit={submitCamp}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-ink">Post a donation camp</h3>
              <button type="button" onClick={() => setShowPostForm(false)} className="text-slate-400 hover:text-ink">×</button>
            </div>
            <div className="space-y-3">
              <input required className="input" placeholder="Camp title" value={campForm.title} onChange={(e) => setCampForm({ ...campForm, title: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <input required type="date" className="input" value={campForm.date} onChange={(e) => setCampForm({ ...campForm, date: e.target.value })} />
                <input className="input" placeholder="09:00-15:00" value={campForm.time} onChange={(e) => setCampForm({ ...campForm, time: e.target.value })} />
              </div>
              <input required className="input" placeholder="Venue" value={campForm.venue} onChange={(e) => setCampForm({ ...campForm, venue: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <input className="input" placeholder="City" value={campForm.city} onChange={(e) => setCampForm({ ...campForm, city: e.target.value })} />
                <input className="input" placeholder="Blood groups (e.g. O-,A+)" value={campForm.bloodGroupsNeeded} onChange={(e) => setCampForm({ ...campForm, bloodGroupsNeeded: e.target.value })} />
              </div>
              <input className="input" placeholder="Address" value={campForm.address} onChange={(e) => setCampForm({ ...campForm, address: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <input className="input" placeholder="Contact person" value={campForm.contactPerson} onChange={(e) => setCampForm({ ...campForm, contactPerson: e.target.value })} />
                <input className="input" placeholder="Phone" value={campForm.phone} onChange={(e) => setCampForm({ ...campForm, phone: e.target.value })} />
              </div>
              <textarea className="input" rows={2} placeholder="Short description" value={campForm.description} onChange={(e) => setCampForm({ ...campForm, description: e.target.value })} />
              {postMsg && (
                <p className={`rounded-xl px-3 py-2 text-xs ${postMsg.includes('submitted') ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                  {postMsg}
                </p>
              )}
              <button type="submit" disabled={posting} className="btn-primary w-full py-2.5">
                {posting ? 'Submitting…' : 'Submit for admin approval'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Full detail modal */}
      {showFull && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/50 p-4" onClick={() => setShowFull(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-ink">{showFull.title}</h3>
              <button onClick={() => setShowFull(null)} className="text-slate-400 hover:text-ink">×</button>
            </div>
            <div className="space-y-3 text-sm">
              {showFull.description && <p className="text-slate-600">{showFull.description}</p>}
              <div className="flex items-center gap-2 text-slate-600">
                <CalendarIcon className="h-4 w-4 text-brand-600" />
                <span>{formatDate(showFull.date)} · {showFull.time}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <MapPinIcon className="h-4 w-4 text-brand-600" />
                <span>{showFull.venue}, {showFull.address}, {showFull.city}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <DropIcon className="h-4 w-4 text-brand-600" />
                <span>Blood groups needed: {showFull.bloodGroupsNeeded}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <UserIcon className="h-4 w-4 text-brand-600" />
                <span>Contact: {showFull.contactPerson} — {showFull.phone}</span>
              </div>
              {showFull.latitude && showFull.longitude && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${showFull.latitude},${showFull.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-brand-700 underline"
                >
                  <MapPinIcon className="h-3.5 w-3.5" /> Open in Google Maps
                </a>
              )}
              <div className="pt-2 border-t border-slate-200 flex gap-2">
                <button
                  onClick={() => {
                    if (navigator.share) {
                      navigator.share({
                        title: showFull.title,
                        text: `${showFull.description}\n\nDate: ${formatDate(showFull.date)} ${showFull.time}\nVenue: ${showFull.venue}, ${showFull.city}\nBlood groups needed: ${showFull.bloodGroupsNeeded}\nContact: ${showFull.contactPerson} (${showFull.phone})`
                      })
                    }
                  }}
                  className="flex-1 btn-outline text-xs"
                >
                  <ShareIcon className="h-3.5 w-3.5" /> Share
                </button>
                <button
                  onClick={() => {
                    // Forward to admin - create a pending camp copy
                    forwardCamp(showFull.campId)
                  }}
                  className="flex-1 btn-primary text-xs"
                >
                  <ForwardIcon className="h-3.5 w-3.5" /> Forward to Admin
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

async function forwardCamp(campId: number) {
  const token = localStorage.getItem('token')
  if (!token) {
    alert('Please log in to forward camps.')
    return
  }
  const linkedId = localStorage.getItem('linkedId')
  const postedBy = linkedId ? parseInt(linkedId, 10) : 0
  try {
    const res = await fetch(`${API_BASE}/api/camps/forward`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ campId, postedBy })
    })
    if (!res.ok) {
      const errText = await res.text()
      alert(errText || 'Could not forward camp.')
      return
    }
    alert('Camp forwarded to admin for approval!')
  } catch {
    alert('Could not forward camp.')
  }
}