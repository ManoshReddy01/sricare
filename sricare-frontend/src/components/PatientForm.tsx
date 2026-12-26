import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Field, FormCard, Message, SectionTitle, SelectField } from './ui'
import { BLOOD_GROUPS } from '../constants'
import { DropIcon } from './icons'
import { API_BASE } from '../config'
import { saveSession } from '../auth'

export default function PatientForm() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    fullName: '',
    dateOfBirth: '',
    gender: '',
    phone: '',
    email: '',
    password: '',
    city: '',
    pincode: '',
    bloodGroup: 'Unknown',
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
      const patientRes = await fetch(`${API_BASE}/api/patients`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: form.fullName,
          dateOfBirth: form.dateOfBirth || null,
          gender: form.gender,
          phone: form.phone,
          email: form.email,
          city: form.city,
          pincode: form.pincode,
          bloodGroup: form.bloodGroup,
        }),
      })

      if (!patientRes.ok) {
        setMessage('Could not save patient details. Please check your input.')
        return
      }

      const patient = await patientRes.json()

      const authRes = await fetch(`${API_BASE}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email,
          password: form.password,
          role: 'PATIENT',
          linkedId: patient.patientId,
        }),
      })

      if (authRes.ok) {
        saveSession(await authRes.json())
        setMessage('Patient registered successfully! Redirecting…')
        setTimeout(() => navigate('/dashboard'), 1200)
      } else {
        const errText = await authRes.text()
        setMessage(`Patient saved, but account creation failed: ${errText}`)
      }
    } catch {
      setMessage('Could not connect to the server. Is the backend running?')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormCard
      title="Patient registration"
      subtitle="Create your account to find blood and keep your records together."
      icon={<DropIcon className="h-6 w-6" />}
    >
      <SectionTitle>Personal details</SectionTitle>
      <div className="grid grid-cols-2 gap-4">
        <Field className="col-span-2" label="Full name" name="fullName" value={form.fullName} onChange={handleChange} placeholder="Your name" />
        <Field label="Date of birth" name="dateOfBirth" type="date" value={form.dateOfBirth} onChange={handleChange} />
        <SelectField label="Gender" name="gender" value={form.gender} onChange={handleChange}>
          <option value="">Select</option>
          <option>Male</option>
          <option>Female</option>
          <option>Other</option>
        </SelectField>
      </div>

      <SectionTitle>Contact and login</SectionTitle>
      <div className="grid grid-cols-2 gap-4">
        <Field className="col-span-2" label="Phone number" name="phone" value={form.phone} onChange={handleChange} placeholder="+91 XXXXX XXXXX" />
        <Field className="col-span-2" label="Email" name="email" value={form.email} onChange={handleChange} placeholder="name@email.com" />
        <Field className="col-span-2" label="Password" name="password" type="password" value={form.password} onChange={handleChange} placeholder="Create a password" />
      </div>

      <SectionTitle>Location</SectionTitle>
      <div className="grid grid-cols-2 gap-4">
        <Field label="City / village" name="city" value={form.city} onChange={handleChange} placeholder="City" />
        <Field label="Pincode" name="pincode" value={form.pincode} onChange={handleChange} placeholder="500001" />
      </div>

      <SectionTitle>Medical</SectionTitle>
      <SelectField label="Your blood group (if known)" name="bloodGroup" value={form.bloodGroup} onChange={handleChange}>
        <option>Unknown</option>
        {BLOOD_GROUPS.map((g) => (
          <option key={g}>{g}</option>
        ))}
      </SelectField>

      <div className="mt-6">
        <Message text={message} />
        <button onClick={handleSubmit} disabled={submitting} className="btn-primary w-full py-3">
          {submitting ? 'Registering…' : 'Register as patient'}
        </button>
      </div>
    </FormCard>
  )
}
