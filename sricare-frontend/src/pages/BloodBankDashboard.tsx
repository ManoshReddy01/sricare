import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import AppShell from '../components/AppShell'
import DemandForecastCard from '../components/DemandForecastCard'
import { Message } from '../components/ui'
import { BLOOD_GROUPS } from '../constants'
import {
  AlertIcon,
  BellIcon,
  ClockIcon,
  DropIcon,
  MinusIcon,
  PlusIcon,
  VolumeOffIcon,
  VolumeOnIcon,
} from '../components/icons'
import { API_BASE } from '../config'

const LOW_STOCK_LIMIT = 5 // below this many units a group is shown with a red border
const STALE_HOURS = 10 // not updated for this long -> alert message and sound
const REMINDER_MS = 5 * 60 * 1000 // repeat the stale alarm every 5 minutes while it is still stale
const POLL_MS = 30000

interface StockItem {
  stockId: number
  bankId: number
  bloodGroup: string
  unitsAvailable: number | null
  expiryDate: string | null
  lastUpdated: string | null
}

interface AlertRequest {
  requestId: number
  patientName: string
  bloodGroup: string
  status: string
  createdAt: string
}

interface GroupSummary {
  group: string
  units: number
  lastUpdated: string | null
  expiryDate: string | null
  recorded: boolean
  stale: boolean
  low: boolean
}

type SoundKind = 'request' | 'stale' | 'test'

function timeAgo(iso: string | null, nowMs: number): string {
  if (!iso) return 'never updated'
  const mins = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const h = Math.floor(mins / 60)
  if (h < 24) return `${h}h ${mins % 60}m ago`
  return `${Math.floor(h / 24)}d ${h % 24}h ago`
}

function schedule(ctx: AudioContext, kind: SoundKind) {
  // each entry: [frequency Hz, start offset s, length s]
  const patterns: Record<SoundKind, [number, number, number][]> = {
    request: [[880, 0, 0.35]],
    test: [[880, 0, 0.25]],
    stale: [
      [988, 0, 0.22],
      [784, 0.3, 0.22],
      [988, 0.6, 0.22],
      [784, 0.9, 0.22],
    ],
  }
  patterns[kind].forEach(([freq, start, len]) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = kind === 'stale' ? 'square' : 'sine'
    osc.frequency.value = freq
    const t0 = ctx.currentTime + start
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(kind === 'stale' ? 0.12 : 0.18, t0 + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + len)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(t0)
    osc.stop(t0 + len + 0.05)
  })
}

export default function BloodBankDashboard() {
  const bankId = localStorage.getItem('linkedId') || '1'

  const [stock, setStock] = useState<StockItem[]>([])
  const [incoming, setIncoming] = useState<AlertRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => Date.now()) // refreshed every minute and on every reload, so "x min ago" stays fresh

  const [soundOn, setSoundOn] = useState(localStorage.getItem('sricare_sound') !== 'off')
  const [soundBlocked, setSoundBlocked] = useState(false)
  const soundOnRef = useRef(soundOn)
  const audioRef = useRef<AudioContext | null>(null)
  const pendingSound = useRef<SoundKind | null>(null)
  const knownRequestIds = useRef<Set<number>>(new Set())
  const firstRequestLoad = useRef(true)
  const lastStaleSound = useRef(0)

  const [mode, setMode] = useState<'add' | 'remove'>('add')
  const [form, setForm] = useState({ bloodGroup: 'O+', units: '', expiryDate: '' })
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')

  // ---------- sound ----------
  useEffect(() => {
    soundOnRef.current = soundOn
    localStorage.setItem('sricare_sound', soundOn ? 'on' : 'off')
  }, [soundOn])

  const ensureAudio = () => {
    if (!audioRef.current) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      audioRef.current = new Ctor()
    }
    return audioRef.current
  }

  const play = useCallback(async (kind: SoundKind) => {
    if (!soundOnRef.current && kind !== 'test') return
    try {
      const ctx = ensureAudio()
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {})
        await new Promise((r) => setTimeout(r, 150))
      }
      if (ctx.state !== 'running') {
        // browsers block sound until the user has clicked on the page once
        pendingSound.current = kind
        setSoundBlocked(true)
        return
      }
      setSoundBlocked(false)
      pendingSound.current = null
      schedule(ctx, kind)
    } catch {
      /* sound is optional */
    }
  }, [])

  useEffect(() => {
    const unlock = () => {
      const ctx = ensureAudio()
      ctx
        .resume()
        .then(() => {
          setSoundBlocked(false)
          if (pendingSound.current && soundOnRef.current) {
            const kind = pendingSound.current
            pendingSound.current = null
            schedule(ctx, kind)
          }
        })
        .catch(() => {})
    }
    window.addEventListener('pointerdown', unlock)
    return () => window.removeEventListener('pointerdown', unlock)
  }, [])

  // ---------- data ----------
  const loadStock = useCallback(() => {
    fetch(`${API_BASE}/api/bloodbanks/${bankId}/stock`)
      .then((res) => res.json())
      .then((data) => {
        setStock(data)
        setNow(Date.now())
      })
      .catch(() => setError('Could not load stock. Is the backend running?'))
      .finally(() => setLoading(false))
  }, [bankId])

  const loadIncoming = useCallback(() => {
    fetch(`${API_BASE}/api/bloodbanks/${bankId}/incoming-alerts`)
      .then((res) => res.json())
      .then((data: AlertRequest[]) => {
        const fresh = data.filter((r) => !knownRequestIds.current.has(r.requestId))
        if (!firstRequestLoad.current && fresh.length > 0) {
          play('request')
        }
        data.forEach((r) => knownRequestIds.current.add(r.requestId))
        firstRequestLoad.current = false
        setIncoming(data)
      })
      .catch(() => {})
  }, [bankId, play])

  useEffect(() => {
    loadStock()
    loadIncoming()
    const poll = setInterval(() => {
      loadStock()
      loadIncoming()
    }, POLL_MS)
    const clock = setInterval(() => setNow(Date.now()), 60000)
    return () => {
      clearInterval(poll)
      clearInterval(clock)
    }
  }, [loadStock, loadIncoming])

  // ---------- one summary per blood group (merges any duplicate rows) ----------
  const groups: GroupSummary[] = useMemo(() => {
    return BLOOD_GROUPS.map((group) => {
      const rows = stock.filter((s) => s.bloodGroup === group)
      const units = rows.reduce((sum, r) => sum + (r.unitsAvailable ?? 0), 0)

      // newest update time across the rows of this group
      let newestMs = 0
      let lastUpdated: string | null = null
      rows.forEach((r) => {
        const t = r.lastUpdated ? new Date(r.lastUpdated).getTime() : 0
        if (t > newestMs) {
          newestMs = t
          lastUpdated = r.lastUpdated
        }
      })

      const expiryDate = rows.map((r) => r.expiryDate).filter((d): d is string => !!d).sort()[0] ?? null
      const recorded = rows.length > 0
      const stale = recorded && (newestMs === 0 || now - newestMs > STALE_HOURS * 3600 * 1000)
      return { group, units, lastUpdated, expiryDate, recorded, stale, low: units < LOW_STOCK_LIMIT }
    })
  }, [stock, now])

  const staleGroups = groups.filter((g) => g.stale)
  const lowGroups = groups.filter((g) => g.low)
  // only groups the bank actually stocks raise a low-stock alert (never-stocked groups stay quiet)
  const lowAlerts = lowGroups.filter((g) => g.recorded)
  const totalUnits = groups.reduce((s, g) => s + g.units, 0)
  const alertCount = staleGroups.length + lowAlerts.length + incoming.length

  // stale alarm: sounds when a group becomes stale, then repeats as a reminder
  const staleKey = staleGroups.map((g) => g.group).join(',')
  useEffect(() => {
    if (!staleKey) {
      lastStaleSound.current = 0
      return
    }
    lastStaleSound.current = 0
    const run = () => {
      if (Date.now() - lastStaleSound.current >= REMINDER_MS) {
        lastStaleSound.current = Date.now()
        play('stale')
      }
    }
    run()
    const t = setInterval(run, 30000)
    return () => clearInterval(t)
  }, [staleKey, soundOn, play])

  // ---------- form ----------
  const selected = groups.find((g) => g.group === form.bloodGroup)
  const unitsNum = parseInt(form.units, 10)
  const validUnits = Number.isFinite(unitsNum) && unitsNum > 0
  const current = selected?.units ?? 0
  const preview = validUnits ? (mode === 'add' ? current + unitsNum : current - unitsNum) : null

  const handleSubmit = async () => {
    setMessage('')
    if (!validUnits) {
      setMessage('Enter a number of units above zero.')
      return
    }
    if (mode === 'remove' && unitsNum > current) {
      setMessage(`Cannot remove ${unitsNum} units of ${form.bloodGroup}; only ${current} in stock.`)
      return
    }
    setSubmitting(true)
    try {
      const response = await fetch(`${API_BASE}/api/bloodbanks/${bankId}/stock/adjust`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bloodGroup: form.bloodGroup,
          unitsChange: mode === 'add' ? unitsNum : -unitsNum,
          expiryDate: mode === 'add' && form.expiryDate ? form.expiryDate : null,
        }),
      })
      if (response.ok) {
        const saved: StockItem = await response.json()
        setMessage(`Stock updated successfully! ${form.bloodGroup} is now ${saved.unitsAvailable ?? 0} units.`)
        setForm({ ...form, units: '', expiryDate: '' })
        loadStock()
      } else {
        setMessage((await response.text()) || 'Could not update stock.')
      }
    } catch {
      setMessage('Could not connect to the server.')
    } finally {
      setSubmitting(false)
    }
  }

  const jumpToGroup = (group: string) => {
    setForm((f) => ({ ...f, bloodGroup: group }))
    document.getElementById('update-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <AppShell
      title="Inventory dashboard"
      subtitle={`Add or remove units as stock moves. Groups with fewer than ${LOW_STOCK_LIMIT} units are outlined in red, and groups not updated for ${STALE_HOURS} hours trigger an alert.`}
      width="xl"
      actions={
        <>
          <button
            onClick={() => setSoundOn(!soundOn)}
            className="btn-outline btn-sm"
            title={soundOn ? 'Alert sounds are on' : 'Alert sounds are off'}
          >
            {soundOn ? <VolumeOnIcon className="h-4 w-4" /> : <VolumeOffIcon className="h-4 w-4" />}
            <span className="hidden sm:inline">{soundOn ? 'Sound on' : 'Sound off'}</span>
          </button>
          <button
            onClick={() => document.getElementById('alerts')?.scrollIntoView({ behavior: 'smooth' })}
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-ink transition hover:border-brand-300"
            aria-label="Alerts"
          >
            <BellIcon className="h-5 w-5" />
            {alertCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                {alertCount}
              </span>
            )}
          </button>
        </>
      }
    >
      {/* summary */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ['Total units', String(totalUnits), 'text-ink'],
          ['Low stock groups', String(lowGroups.length), lowGroups.length ? 'text-red-600' : 'text-ink'],
          ['Need an update', String(staleGroups.length), staleGroups.length ? 'text-amber-600' : 'text-ink'],
          ['New requests', String(incoming.length), incoming.length ? 'text-brand-700' : 'text-ink'],
        ].map(([label, value, color]) => (
          <div key={label} className="card p-5">
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className={`mt-1 text-3xl font-extrabold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* demand forecasting & adaptive policy */}
      <DemandForecastCard bankId={bankId} />

      {/* alerts */}
      <div id="alerts" className="card mb-6 scroll-mt-24 p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="section-title mb-0">Alerts ({alertCount})</p>
          <button onClick={() => play('test')} className="text-xs font-semibold text-brand-700 hover:underline">
            Test sound
          </button>
        </div>

        {soundBlocked && soundOn && (
          <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800">
            Your browser blocks sound until you click somewhere on this page. Click anywhere once to turn alert sounds on.
          </p>
        )}

        {alertCount === 0 && (
          <p className="rounded-xl bg-emerald-50 px-3.5 py-3 text-sm text-emerald-700">
            All clear: stock levels look fine and every group was updated within the last {STALE_HOURS} hours.
          </p>
        )}

        <div className="flex flex-col gap-2">
          {staleGroups.map((g) => (
            <div key={`stale-${g.group}`} className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <p className="flex items-center gap-2 text-sm text-amber-900">
                <ClockIcon className="h-5 w-5 shrink-0 text-amber-600" />
                <span>
                  <b>{g.group}</b> was last updated {timeAgo(g.lastUpdated, now)}, which is over {STALE_HOURS} hours. Please confirm the current stock.
                </span>
              </p>
              <button onClick={() => jumpToGroup(g.group)} className="btn-outline btn-sm shrink-0">
                Update now
              </button>
            </div>
          ))}
          {lowAlerts.map((g) => (
            <div key={`low-${g.group}`} className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
              <p className="flex items-center gap-2 text-sm text-red-800">
                <AlertIcon className="h-5 w-5 shrink-0 text-red-600" />
                <span>
                  <b>{g.group}</b> is low: {g.units === 0 ? 'no units left' : `only ${g.units} ${g.units === 1 ? 'unit' : 'units'} left`}.
                </span>
              </p>
              <button onClick={() => jumpToGroup(g.group)} className="btn-outline btn-sm shrink-0">
                Add stock
              </button>
            </div>
          ))}
          {incoming.map((r) => (
            <div key={`req-${r.requestId}`} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-ink">
              <DropIcon className="h-5 w-5 shrink-0 text-brand-600" />
              <span>
                New request: <b>{r.patientName}</b> needs <b>{r.bloodGroup}</b> ({timeAgo(r.createdAt, now)}).
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* stock grid */}
      <p className="section-title">Current stock</p>
      {loading && <p className="mb-4 text-sm text-slate-400">Loading…</p>}
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <p className="-mt-2 mb-4 text-xs text-slate-400">
        Groups with no stock recorded are shown as 0 units. Click any group to update it.
      </p>
      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {groups.map((g) => (
          <button
            key={g.group}
            onClick={() => jumpToGroup(g.group)}
            className={`relative rounded-2xl border-2 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lg ${
              g.low ? 'border-red-500 bg-red-50/70 shadow-red-100' : 'border-slate-200 bg-white'
            } ${form.bloodGroup === g.group ? 'ring-2 ring-brand-400 ring-offset-2' : ''}`}
          >
            <div className="flex items-start justify-between">
              <span className="text-2xl font-extrabold text-ink">{g.group}</span>
              {g.low && (
                <span className="flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  <AlertIcon className="h-3 w-3" /> LOW
                </span>
              )}
            </div>
            <p className={`mt-3 text-4xl font-extrabold leading-none ${g.low ? 'text-red-600' : 'text-ink'}`}>{g.units}</p>
            <p className="mt-1 text-xs text-slate-500">{g.units === 1 ? 'unit' : 'units'}</p>

            <div className="mt-3 border-t border-slate-200/80 pt-2 text-[11px] leading-snug text-slate-500">
              {g.recorded ? (
                <p className={`flex items-center gap-1 ${g.stale ? 'font-semibold text-amber-700' : ''}`}>
                  <ClockIcon className="h-3.5 w-3.5" />
                  {g.stale ? 'Needs update · ' : 'Updated '}
                  {timeAgo(g.lastUpdated, now)}
                </p>
              ) : (
                <p>No stock recorded yet</p>
              )}
              {g.expiryDate && <p>Earliest expiry {g.expiryDate}</p>}
            </div>
          </button>
        ))}
      </div>

      {/* update form */}
      <div id="update-form" className="card mx-auto max-w-xl scroll-mt-24 p-6">
        <p className="section-title">Update inventory</p>

        <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1">
          <button
            onClick={() => setMode('add')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
              mode === 'add' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500'
            }`}
          >
            <PlusIcon className="h-4 w-4" /> Add units
          </button>
          <button
            onClick={() => setMode('remove')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
              mode === 'remove' ? 'bg-white text-red-700 shadow-sm' : 'text-slate-500'
            }`}
          >
            <MinusIcon className="h-4 w-4" /> Remove units
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label" htmlFor="bb-group">Blood group</label>
            <select
              id="bb-group"
              className="input"
              value={form.bloodGroup}
              onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
            >
              {BLOOD_GROUPS.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="bb-units">Units to {mode === 'add' ? 'add' : 'remove'}</label>
            <input
              id="bb-units"
              type="number"
              min={1}
              className="input"
              value={form.units}
              onChange={(e) => setForm({ ...form, units: e.target.value })}
              placeholder="e.g. 5"
            />
          </div>
          {mode === 'add' && (
            <div className="col-span-2">
              <label className="label" htmlFor="bb-expiry">Expiry date (optional)</label>
              <input
                id="bb-expiry"
                type="date"
                className="input"
                value={form.expiryDate}
                onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              />
            </div>
          )}
        </div>

        <p className="mt-4 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600">
          {form.bloodGroup} currently has <b className="text-ink">{current}</b> {current === 1 ? 'unit' : 'units'}
          {preview !== null && (
            <>
              {' '}→ after this update:{' '}
              <b className={preview < 0 ? 'text-red-600' : preview < LOW_STOCK_LIMIT ? 'text-red-600' : 'text-emerald-700'}>
                {preview}
              </b>
              {preview >= 0 && preview < LOW_STOCK_LIMIT && ' (will be marked low)'}
            </>
          )}
        </p>

        <div className="mt-4">
          <Message text={message} />
          <button onClick={handleSubmit} disabled={submitting} className="btn-primary w-full py-3">
            {submitting ? 'Saving…' : mode === 'add' ? 'Add to inventory' : 'Remove from inventory'}
          </button>
        </div>
      </div>
    </AppShell>
  )
}
