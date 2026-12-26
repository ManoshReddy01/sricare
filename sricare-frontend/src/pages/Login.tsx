import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AuthLayout from '../components/AuthLayout'
import { Message } from '../components/ui'
import { API_BASE } from '../config'
import { ROLE_LABEL, homePathFor, saveSession } from '../auth'
import { GlobeIcon } from '../components/icons'

const tabs: { label: string; role: string }[] = [
  { label: 'Patient', role: 'PATIENT' },
  { label: 'Donor', role: 'DONOR' },
  { label: 'Blood bank', role: 'BLOODBANK' },
  { label: 'Hospital', role: 'HOSPITAL' },
  { label: 'Admin', role: 'ADMIN' },
]

export default function Login() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const roleLabels: Record<string, string> = {
    PATIENT: t('auth.rolePatient'),
    DONOR: t('auth.roleDonor'),
    BLOODBANK: t('auth.roleBloodBank'),
    HOSPITAL: t('auth.roleHospital'),
    ADMIN: t('auth.roleAdmin'),
  }
  const [activeRole, setActiveRole] = useState(localStorage.getItem('lastRoleTab') || 'PATIENT')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)

  const handleLogin = async () => {
    setError('')
    setLoading(true)
    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })

      if (!response.ok) {
        const errText = await response.text()
        setError(errText || 'Invalid email or password.')
        return
      }

      const data = await response.json()

      if (data.role !== activeRole) {
        setActiveRole(data.role)
        setError(
          `This account is registered as ${ROLE_LABEL[data.role] || data.role}. We switched the tab for you, so press Log in again.`
        )
        return
      }

      saveSession(data)
      localStorage.setItem('lastRoleTab', data.role)
      navigate(homePathFor(data.role))
    } catch {
      setError('Could not connect to the server. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleLogin = async () => {
    setError('')
    setGoogleLoading(true)
    try {
      // This would normally use the Google Identity Services SDK
      // For demo purposes we'll simulate it
      const googleId = 'demo-google-' + Date.now()
      const name = email.split('@')[0] || 'User'
      const role = activeRole

      const response = await fetch(`${API_BASE}/api/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ googleId, email, name, role }),
      })

      if (!response.ok) {
        const errText = await response.text()
        setError(errText || 'Google sign-in failed.')
        return
      }

      const data = await response.json()
      saveSession(data)
      localStorage.setItem('lastRoleTab', data.role)
      navigate(homePathFor(data.role))
    } catch {
      setError('Could not connect to the server.')
    } finally {
      setGoogleLoading(false)
    }
  }

  return (
    <AuthLayout title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')}>
      <p className="label">I am a</p>
      <div className="mb-6 grid grid-cols-5 gap-1 rounded-2xl bg-slate-100 p-1">
        {tabs.map((tab) => (
          <button
            key={tab.role}
            onClick={() => setActiveRole(tab.role)}
            className={`rounded-xl px-1 py-2 text-[11px] font-semibold transition sm:text-xs ${
              activeRole === tab.role
                ? 'bg-white text-brand-700 shadow-sm'
                : 'text-slate-500 hover:text-ink'
            }`}
          >
            {roleLabels[tab.role] || tab.label}
          </button>
        ))}
      </div>

      <label className="label" htmlFor="email">
        {t('common.email')}
      </label>
      <input
        id="email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="name@email.com"
        className="input mb-4"
      />

      <label className="label" htmlFor="password">
        {t('common.password')}
      </label>
      <input
        id="password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
        placeholder="••••••••"
        className="input mb-2"
      />

      <div className="mb-5 flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm text-slate-500 cursor-pointer">
          <input type="checkbox" className="rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
          {t('auth.rememberMe')}
        </label>
        <button onClick={() => navigate('/forgot-password')} className="text-sm font-semibold text-brand-700 hover:underline">
          {t('auth.forgotPassword')}
        </button>
      </div>

      <Message text={error} />

      <button onClick={handleLogin} disabled={loading} className="btn-primary w-full py-3">
        {loading ? t('common.loading') : t('common.login')}
      </button>

      <div className="my-5 relative">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-slate-200" />
        </div>
        <div className="relative flex justify-center text-sm">
          <span className="bg-white px-2 text-slate-400">Or continue with</span>
        </div>
      </div>

      {activeRole === 'PATIENT' || activeRole === 'DONOR' ? (
        <button
          onClick={handleGoogleLogin}
          disabled={googleLoading || !email}
          className="btn-outline w-full py-3 flex items-center justify-center gap-2"
        >
          <GlobeIcon className="h-5 w-5" />
          {googleLoading ? t('common.loading') : t('auth.googleSignIn')}
        </button>
      ) : (
        <p className="text-center text-sm text-slate-500">
          Google sign-in is available for Patient and Donor roles only.
        </p>
      )}

      <p className="mt-6 text-center text-sm text-slate-500">
        <button onClick={() => navigate('/signup')} className="font-semibold text-brand-700 hover:underline">
          {t('auth.noAccount')}
        </button>
      </p>
    </AuthLayout>
  )
}
