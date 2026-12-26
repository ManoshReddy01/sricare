import { useState } from 'react'
import AppShell from '../components/AppShell'
import { Field, Message, SelectField, TextAreaField } from '../components/ui'
import { RECORD_TYPES } from '../constants'
import { API_BASE } from '../config'

export default function AddPatientRecord() {
  const [form, setForm] = useState({
    patientId: '',
    recordType: 'PRESCRIPTION',
    recordDate: '',
    doctorOrDepartment: '',
    notes: '',
    hospitalName: localStorage.getItem('hospitalName') || '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    setMessage('')
    try {
      const response = await fetch(`${API_BASE}/api/records`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: parseInt(form.patientId),
          recordType: form.recordType,
          recordDate: form.recordDate || null,
          doctorOrDepartment: form.doctorOrDepartment,
          notes: form.notes,
          hospitalName: form.hospitalName,
        }),
      })

      if (response.ok) {
        setMessage('Record added successfully!')
        setForm({ ...form, patientId: '', doctorOrDepartment: '', notes: '' })
      } else {
        setMessage('Could not save the record. Please check the patient ID.')
      }
    } catch {
      setMessage('Could not connect to the server. Is the backend running?')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AppShell
      title="Add patient record"
      subtitle="Quick entry by patient ID. For search and image upload, use Find a patient."
      back={{ to: '/dashboard', label: 'Dashboard' }}
      width="md"
    >
      <div className="card mx-auto grid max-w-xl grid-cols-2 gap-4 p-6">
        <Field label="Patient ID" name="patientId" value={form.patientId} onChange={handleChange} placeholder="e.g. 1" />
        <SelectField label="Record type" name="recordType" value={form.recordType} onChange={handleChange}>
          {Object.entries(RECORD_TYPES).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </SelectField>
        <Field label="Date" name="recordDate" type="date" value={form.recordDate} onChange={handleChange} />
        <Field label="Doctor / department" name="doctorOrDepartment" value={form.doctorOrDepartment} onChange={handleChange} placeholder="Dr. name / dept" />
        <Field className="col-span-2" label="Hospital name" name="hospitalName" value={form.hospitalName} onChange={handleChange} placeholder="City General Hospital" />
        <TextAreaField className="col-span-2" label="Notes" name="notes" value={form.notes} onChange={handleChange} placeholder="Diagnosis, medicines or bill details" />
        <div className="col-span-2">
          <Message text={message} />
          <button onClick={handleSubmit} disabled={submitting} className="btn-primary w-full">
            {submitting ? 'Saving…' : 'Save record'}
          </button>
        </div>
      </div>
    </AppShell>
  )
}
