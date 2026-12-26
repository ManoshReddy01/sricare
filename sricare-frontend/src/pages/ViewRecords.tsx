import { useEffect, useState } from 'react'
import AppShell from '../components/AppShell'
import { Lightbox } from '../components/ui'
import { RECORD_TYPES } from '../constants'
import { API_BASE } from '../config'

interface PatientRecord {
  recordId: number
  patientId: number
  recordType: string
  recordDate: string | null
  doctorOrDepartment: string
  notes: string
  hospitalName: string
  imageData: string | null
}

export default function ViewRecords() {
  const [records, setRecords] = useState<PatientRecord[]>([])
  const linkedId = localStorage.getItem('linkedId')
  const [loading, setLoading] = useState(!!linkedId)
  const [error, setError] = useState(linkedId ? '' : 'No patient profile linked to this account.')
  const [zoom, setZoom] = useState<string | null>(null)

  useEffect(() => {
    if (!linkedId) return

    fetch(`${API_BASE}/api/records/patient/${linkedId}`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to fetch records')
        return res.json()
      })
      .then((data: PatientRecord[]) =>
        setRecords([...data].sort((a, b) => (b.recordDate || '').localeCompare(a.recordDate || '')))
      )
      .catch(() => setError('Could not load your records. Is the backend running?'))
      .finally(() => setLoading(false))
  }, [linkedId])

  return (
    <AppShell
      title="My records"
      subtitle="Prescriptions, medical reports and bills added by your hospital, newest first."
      back={{ to: '/dashboard', label: 'Dashboard' }}
      width="md"
    >
      {loading && <p className="text-sm text-slate-400">Loading…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!loading && !error && records.length === 0 && (
        <div className="card p-10 text-center text-slate-400">No records found yet.</div>
      )}

      <div className="flex flex-col gap-4">
        {records.map((r) => {
          const t = RECORD_TYPES[r.recordType] || { label: r.recordType, chip: 'bg-slate-100 text-slate-600' }
          return (
            <div key={r.recordId} className="card p-5">
              <div className="flex items-center justify-between">
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${t.chip}`}>{t.label}</span>
                <span className="text-xs text-slate-400">{r.recordDate}</span>
              </div>
              <p className="mt-3 font-semibold text-ink">{r.doctorOrDepartment}</p>
              <p className="text-xs text-slate-500">{r.hospitalName}</p>
              {r.notes && <p className="mt-3 text-sm leading-relaxed text-slate-600">{r.notes}</p>}
              {r.imageData && (
                <img
                  src={r.imageData}
                  alt="Record"
                  onClick={() => setZoom(r.imageData)}
                  className="mt-4 max-h-56 cursor-zoom-in rounded-xl border border-slate-200 object-contain"
                />
              )}
            </div>
          )
        })}
      </div>
      <Lightbox src={zoom} onClose={() => setZoom(null)} />
    </AppShell>
  )
}
