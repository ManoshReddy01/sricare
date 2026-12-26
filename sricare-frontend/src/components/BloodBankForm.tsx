import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Field, FormCard, Message, SectionTitle } from './ui'
import { BankIcon, PinIcon } from './icons'
import { API_BASE } from '../config'
import { saveSession } from '../auth'

export default function BloodBankForm() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    licenseId: '',
    phone: '',
    email: '',
    password: '',
    address: '',
    city: '',
    pincode: '',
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
      const bankRes = await fetch(`${API_BASE}/api/bloodbanks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          licenseId: form.licenseId,
          phone: form.phone,
          email: form.email,
          address: form.address,
          city: form.city,
          pincode: form.pincode,
          latitude: location?.lat ?? null,
          longitude: location?.lng ?? null,
          verified: false,
        }),
      })

      if (!bankRes.ok) {
        setMessage('Could not save blood bank details.')
        return
      }

      const bank = await bankRes.json()

      const authRes = await fetch(`${API_BASE}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email,
          password: form.password,
          role: 'BLOODBANK',
          linkedId: bank.bankId,
        }),
      })

      if (authRes.ok) {
        saveSession(await authRes.json())
        setMessage('Blood bank registered successfully! Redirecting…')
        setTimeout(() => navigate('/bloodbank/dashboard'), 1200)
      } else {
        const errText = await authRes.text()
        setMessage(`Bank saved, but account creation failed: ${errText}`)
      }
    } catch {
      setMessage('Could not connect to the server. Is the backend running?')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormCard
      title="Blood bank registration"
      subtitle="Keep your stock current and respond to requests from patients."
      icon={<BankIcon className="h-6 w-6" />}
    >
      <SectionTitle>Blood bank details</SectionTitle>
      <div className="grid grid-cols-2 gap-4">
        <Field className="col-span-2" label="Blood bank name" name="name" value={form.name} onChange={handleChange} placeholder="e.g. City Blood Bank" />
        <Field className="col-span-2" label="License ID" name="licenseId" value={form.licenseId} onChange={handleChange} placeholder="e.g. BB-TS-1042" />
        <Field label="Phone" name="phone" value={form.phone} onChange={handleChange} placeholder="+91 XXXXX XXXXX" />
        <Field label="City" name="city" value={form.city} onChange={handleChange} placeholder="City" />
        <Field label="Pincode" name="pincode" value={form.pincode} onChange={handleChange} placeholder="500001" />
        <Field label="Address" name="address" value={form.address} onChange={handleChange} placeholder="Street, area" />
      </div>

      <button
        type="button"
        onClick={detectLocation}
        className="mt-4 flex w-full items-center justify-between rounded-xl border border-dashed border-brand-300 bg-brand-50/60 px-4 py-3 text-sm transition hover:bg-brand-50"
      >
        <span className="flex items-center gap-2 text-slate-600">
          <PinIcon className="h-5 w-5 text-brand-600" />
          Use this device’s location for the blood bank
        </span>
        <span className="text-xs font-semibold text-brand-700">Enable</span>
      </button>
      {locationStatus ? (
        <p className={`mt-2 text-xs ${location ? 'text-emerald-600' : 'text-slate-500'}`}>{locationStatus}</p>
      ) : (
        <p className="mt-2 text-xs text-slate-400">Needed so patients can find your bank on the map.</p>
      )}

      <SectionTitle>Login</SectionTitle>
      <div className="grid grid-cols-2 gap-4">
        <Field className="col-span-2" label="Email" name="email" value={form.email} onChange={handleChange} placeholder="name@bloodbank.com" />
        <Field className="col-span-2" label="Password" name="password" type="password" value={form.password} onChange={handleChange} placeholder="Create a password" />
      </div>

      <div className="mt-6">
        <Message text={message} />
        <button onClick={handleSubmit} disabled={submitting} className="btn-primary w-full py-3">
          {submitting ? 'Registering…' : 'Register blood bank'}
        </button>
      </div>
    </FormCard>
  )
}
