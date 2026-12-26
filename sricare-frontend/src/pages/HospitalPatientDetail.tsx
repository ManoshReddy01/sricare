import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import AppShell from '../components/AppShell'
import { Field, Lightbox, Message, SelectField, TextAreaField } from '../components/ui'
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

export default function HospitalPatientDetail() {
  const { patientId } = useParams()
  const [records, setRecords] = useState<PatientRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [zoom, setZoom] = useState<string | null>(null)

  const [form, setForm] = useState({
    recordType: 'PRESCRIPTION',
    recordDate: '',
    doctorOrDepartment: '',
    notes: '',
    hospitalName: localStorage.getItem('hospitalName') || '',
  })
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')

  const loadRecords = () => {
    fetch(`${API_BASE}/api/records/patient/${patientId}`)
      .then((res) => res.json())
      .then((data: PatientRecord[]) =>
        setRecords([...data].sort((a, b) => (b.recordDate || '').localeCompare(a.recordDate || '')))
      )
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadRecords()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setImagePreview(reader.result as string)
    reader.readAsDataURL(file)
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    setMessage('')
    try {
      const response = await fetch(`${API_BASE}/api/records`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: parseInt(patientId!),
          recordType: form.recordType,
          recordDate: form.recordDate || null,
          doctorOrDepartment: form.doctorOrDepartment,
          notes: form.notes,
          hospitalName: form.hospitalName,
          imageData: imagePreview,
        }),
      })
      if (response.ok) {
        setMessage('Record added successfully!')
        setForm({ ...form, recordType: 'PRESCRIPTION', recordDate: '', doctorOrDepartment: '', notes: '' })
        setImagePreview(null)
        loadRecords()
      } else {
        setMessage('Could not save the record.')
      }
    } catch {
      setMessage('Could not connect to the server.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AppShell
      title={`Patient #${patientId}`}
      subtitle="Records are listed newest first. Patients can see everything you add here."
      back={{ to: '/hospital/search', label: 'Back to search' }}
      width="xl"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <p className="section-title">Records ({records.length})</p>
          {loading && <p className="text-sm text-slate-400">Loading…</p>}
          {!loading && records.length === 0 && (
            <div className="card p-10 text-center text-slate-400">No records yet.</div>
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
                      className="mt-4 max-h-52 cursor-zoom-in rounded-xl border border-slate-200 object-contain"
                    />
                  )}
                </div>
              )
            })}
          </div>
        </div>

        <div className="lg:col-span-2">
          <p className="section-title">Add new record</p>
          <div className="card flex flex-col gap-4 p-5">
            <SelectField label="Record type" name="recordType" value={form.recordType} onChange={handleChange}>
              {Object.entries(RECORD_TYPES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </SelectField>
            <Field label="Date" name="recordDate" type="date" value={form.recordDate} onChange={handleChange} />
            <Field label="Doctor / department" name="doctorOrDepartment" value={form.doctorOrDepartment} onChange={handleChange} placeholder="Dr. name / department" />
            <Field label="Hospital name" name="hospitalName" value={form.hospitalName} onChange={handleChange} placeholder="Hospital name" />
            <TextAreaField label="Notes" name="notes" value={form.notes} onChange={handleChange} placeholder="Diagnosis, medicines or bill details" />

            <div>
              <label className="label" htmlFor="recordImage">
                Prescription / report image
              </label>
              <input
                id="recordImage"
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="block w-full text-xs text-slate-500 file:mr-3 file:rounded-full file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-brand-700 hover:file:bg-brand-100"
              />
              {imagePreview && (
                <img src={imagePreview} alt="Preview" className="mt-3 max-h-40 rounded-xl border border-slate-200" />
              )}
            </div>

            <div>
              <Message text={message} />
              <button onClick={handleSubmit} disabled={submitting} className="btn-primary w-full">
                {submitting ? 'Saving…' : 'Save record'}
              </button>
            </div>
          </div>
        </div>
      </div>
      <Lightbox src={zoom} onClose={() => setZoom(null)} />
    </AppShell>
  )
}
