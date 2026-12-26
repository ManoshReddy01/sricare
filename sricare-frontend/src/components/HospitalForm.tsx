import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Field, FormCard, Message, SectionTitle } from './ui'
import { HospitalIcon } from './icons'
import { API_BASE } from '../config'
import { saveSession } from '../auth'

export default function HospitalForm() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    hospitalName: '',
    registrationId: '',
    phone: '',
    email: '',
    password: '',
    city: '',
    address: '',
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
      const authRes = await fetch(`${API_BASE}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email,
          password: form.password,
          role: 'HOSPITAL',
        }),
      })

      if (authRes.ok) {
        saveSession(await authRes.json())
        localStorage.setItem('hospitalName', form.hospitalName)
        setMessage('Hospital account created! Redirecting…')
        setTimeout(() => navigate('/dashboard'), 1200)
      } else {
        const errText = await authRes.text()
        setMessage(errText || 'Could not create account.')
      }
    } catch {
      setMessage('Could not connect to the server. Is the backend running?')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormCard
      title="Hospital registration"
      subtitle="Hospital staff can search patients and add their records."
      icon={<HospitalIcon className="h-6 w-6" />}
    >
      <SectionTitle>Hospital details</SectionTitle>
      <div className="grid grid-cols-2 gap-4">
        <Field className="col-span-2" label="Hospital name" name="hospitalName" value={form.hospitalName} onChange={handleChange} placeholder="City General Hospital" />
        <Field className="col-span-2" label="Registration / license ID" name="registrationId" value={form.registrationId} onChange={handleChange} placeholder="e.g. HOSP-TS-2201" />
        <Field label="Phone number" name="phone" value={form.phone} onChange={handleChange} placeholder="+91 XXXXX XXXXX" />
        <Field label="City" name="city" value={form.city} onChange={handleChange} placeholder="City" />
        <Field className="col-span-2" label="Address" name="address" value={form.address} onChange={handleChange} placeholder="Full address" />
      </div>

      <SectionTitle>Login</SectionTitle>
      <div className="grid grid-cols-2 gap-4">
        <Field className="col-span-2" label="Email" name="email" value={form.email} onChange={handleChange} placeholder="name@hospital.com" />
        <Field className="col-span-2" label="Password" name="password" type="password" value={form.password} onChange={handleChange} placeholder="Create a password" />
      </div>

      <div className="mt-6">
        <Message text={message} />
        <button onClick={handleSubmit} disabled={submitting} className="btn-primary w-full py-3">
          {submitting ? 'Registering…' : 'Register hospital'}
        </button>
      </div>
    </FormCard>
  )
}
