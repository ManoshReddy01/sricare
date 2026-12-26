import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { Message, Field } from '../components/ui'
import { API_BASE } from '../config'
import { ArrowRightIcon } from '../components/icons'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const [step, setStep] = useState<'email' | 'token' | 'done'>('email')
  const [email, setEmail] = useState('')
  const [token, setToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const handleRequestReset = async () => {
    if (!email.trim()) { setMessage('Enter your email.'); return }
    setLoading(true)
    setMessage('')
    try {
      const res = await fetch(`${API_BASE}/api/auth/forgot-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      })
      const raw = await res.text()
      let data: { token?: string; message?: string } = {}
      try { data = JSON.parse(raw) } catch { data = { message: raw } }
      if (!res.ok) {
        setMessage(data.message || raw || 'Could not send reset link.')
        return
      }
      if (!data.token) {
        setMessage(data.message || 'If that email is registered, a reset link has been sent.')
        return
      }
      setMessage(`Reset token: ${data.token} (copy it — no email server in demo)`)
      setStep('token')
    } catch {
      setMessage('Could not connect to the server.')
    } finally { setLoading(false) }
  }

  const handleReset = async () => {
    if (!token.trim() || !newPassword || !confirmPassword) {
      setMessage('Fill in all fields.'); return
    }
    if (newPassword !== confirmPassword) {
      setMessage('Passwords do not match.'); return
    }
    if (newPassword.length < 6) {
      setMessage('Password must be at least 6 characters.'); return
    }
    setLoading(true)
    setMessage('')
    try {
      const res = await fetch(`${API_BASE}/api/auth/reset-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, token, newPassword })
      })
      const raw = await res.text()
      let data: { message?: string } = {}
      try { data = JSON.parse(raw) } catch { data = { message: raw } }
      if (!res.ok) {
        setMessage(data.message || raw || 'Reset failed.')
        return
      }
      setMessage(data.message || 'Your password has been updated. You can log in now.')
      setStep('done')
    } catch {
      setMessage('Could not connect to the server.')
    } finally { setLoading(false) }
  }

  return (
    <AuthLayout title="Reset password" subtitle={step === 'email' ? 'We\'ll send a reset link to your email.' : step === 'token' ? 'Enter the token and your new password.' : 'All set! You can log in now.'}>
      {step === 'email' && (
        <div>
          <Field label="Email" name="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@email.com" />
          <Message text={message} />
          <button onClick={handleRequestReset} disabled={loading} className="btn-primary w-full py-3 mt-2">
            {loading ? 'Sending…' : 'Send reset link'}
          </button>
        </div>
      )}
      {step === 'token' && (
        <div>
          <Field label="Reset token" name="token" value={token} onChange={e => setToken(e.target.value)} placeholder="Paste the token here" />
          <Field label="New password" name="newPassword" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="At least 6 characters" />
          <Field label="Confirm password" name="confirmPassword" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Repeat new password" />
          <Message text={message} />
          <button onClick={handleReset} disabled={loading} className="btn-primary w-full py-3 mt-2">
            {loading ? 'Resetting…' : 'Reset password'}
          </button>
        </div>
      )}
      {step === 'done' && (
        <div className="text-center py-6">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
            <ArrowRightIcon className="h-8 w-8 text-emerald-600" />
          </div>
          <p className="text-sm text-emerald-700">{message}</p>
          <button onClick={() => navigate('/login')} className="btn-primary mt-4">Go to login</button>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-slate-500">
        {step !== 'done' && (
          <>
            Remember your password?{' '}
            <button onClick={() => navigate('/login')} className="font-semibold text-brand-700 hover:underline">
              Log in
            </button>
          </>
        )}
      </p>
    </AuthLayout>
  )
}