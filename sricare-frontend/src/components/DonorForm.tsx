import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Field, FormCard, Message, SectionTitle, SelectField } from './ui'
import { BLOOD_GROUPS } from '../constants'
import { HeartIcon, PinIcon } from './icons'
import { API_BASE } from '../config'
import { saveSession } from '../auth'

export default function DonorForm() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    fullName: '',
    dateOfBirth: '',
    gender: '',
    bloodGroup: 'A+',
    weightKg: '',
    phone: '',
    email: '',
    password: '',
    city: '',
    pincode: '',
    lastDonationDate: '',
  })
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [locationStatus, setLocationStatus] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const detectLocation = () => {
    setLocationStatus('Detecting…')
    if (!navigator.geolocation) {
      setLocationStatus('Geolocation not supported by your browser.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({ lat: position.coords.latitude, lng: position.coords.longitude })
        setLocationStatus('Location captured ✓')
      },
      () => setLocationStatus('Location access denied. Please allow location access.')
    )
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    setMessage('')
    try {
      // Step 1: save the donor profile
      const donorRes = await fetch(`${API_BASE}/api/donors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: form.fullName,
          dateOfBirth: form.dateOfBirth || null,
          gender: form.gender,
          bloodGroup: form.bloodGroup,
          weightKg: form.weightKg ? parseInt(form.weightKg) : null,
          phone: form.phone,
          email: form.email,
          city: form.city,
          pincode: form.pincode,
          latitude: location?.lat || null,
          longitude: location?.lng || null,
          lastDonationDate: form.lastDonationDate || null,
          isAvailable: true,
          hasChronicCondition: false,
        }),
      })

      if (!donorRes.ok) {
        setMessage('Could not save donor details. Please check your input.')
        return
      }

      const donor = await donorRes.json()

      // Step 2: create the login account linked to this donor
      const authRes = await fetch(`${API_BASE}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email,
          password: form.password,
          role: 'DONOR',
          linkedId: donor.donorId,
        }),
      })

      if (authRes.ok) {
        saveSession(await authRes.json())
        setMessage('Donor registered successfully! Redirecting…')
        setTimeout(() => navigate('/dashboard'), 1200)
      } else {
        const errText = await authRes.text()
        setMessage(`Donor saved, but account creation failed: ${errText}`)
      }
    } catch {
      setMessage('Could not connect to the server. Is the backend running?')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormCard
      title="Donor registration"
      subtitle="Share a little about yourself so we can match you to people nearby."
      icon={<HeartIcon className="h-6 w-6" />}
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
        <SelectField label="Blood group" name="bloodGroup" value={form.bloodGroup} onChange={handleChange}>
          {BLOOD_GROUPS.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </SelectField>
        <Field label="Weight (kg)" name="weightKg" value={form.weightKg} onChange={handleChange} placeholder="60" />
      </div>

      <SectionTitle>Contact and login</SectionTitle>
      <div className="grid grid-cols-2 gap-4">
        <Field className="col-span-2" label="Phone number" name="phone" value={form.phone} onChange={handleChange} placeholder="+91 XXXXX XXXXX" />
        <Field className="col-span-2" label="Email" name="email" value={form.email} onChange={handleChange} placeholder="name@email.com" />
        <Field className="col-span-2" label="Password" name="password" type="password" value={form.password} onChange={handleChange} placeholder="Create a password" />
      </div>

      <SectionTitle>Location</SectionTitle>
      <button
        type="button"
        onClick={detectLocation}
        className="mb-2 flex w-full items-center justify-between rounded-xl border border-dashed border-brand-300 bg-brand-50/60 px-4 py-3 text-sm transition hover:bg-brand-50"
      >
        <span className="flex items-center gap-2 text-slate-600">
          <PinIcon className="h-5 w-5 text-brand-600" />
          Use my current location
        </span>
        <span className="text-xs font-semibold text-brand-700">Enable</span>
      </button>
      {locationStatus && (
        <p className={`mb-3 text-xs ${location ? 'text-emerald-600' : 'text-slate-500'}`}>{locationStatus}</p>
      )}
      <div className="grid grid-cols-2 gap-4">
        <Field label="City" name="city" value={form.city} onChange={handleChange} placeholder="City" />
        <Field label="Pincode" name="pincode" value={form.pincode} onChange={handleChange} placeholder="500001" />
      </div>

      <SectionTitle>Health</SectionTitle>
      <Field label="Last donation date (if any)" name="lastDonationDate" type="date" value={form.lastDonationDate} onChange={handleChange} />

      <div className="mt-6">
        <Message text={message} />
        <button onClick={handleSubmit} disabled={submitting} className="btn-primary w-full py-3">
          {submitting ? 'Registering…' : 'Register as donor'}
        </button>
      </div>
    </FormCard>
  )
}
