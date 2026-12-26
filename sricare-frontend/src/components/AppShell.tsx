import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Logo from './Logo'
import VoiceAssistant from './VoiceAssistant'
import DonationCampNotifications from './DonationCampNotifications'
import LanguageSelector from './LanguageSelector'
import { LogoutIcon } from './icons'
import { ROLE_LABEL, clearSession } from '../auth'

const ROLE_KEY: Record<string, string> = {
  PATIENT: 'auth.rolePatient',
  DONOR: 'auth.roleDonor',
  BLOODBANK: 'auth.roleBloodBank',
  HOSPITAL: 'auth.roleHospital',
  ADMIN: 'auth.roleAdmin',
}

const widths = {
  md: 'max-w-3xl',
  lg: 'max-w-5xl',
  xl: 'max-w-6xl',
}

export default function AppShell({
  title,
  subtitle,
  back,
  actions,
  width = 'lg',
  children,
}: {
  title: string
  subtitle?: string
  back?: { to: string; label: string }
  actions?: ReactNode
  width?: 'md' | 'lg' | 'xl'
  children: ReactNode
}) {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const email = localStorage.getItem('email')
  const role = localStorage.getItem('role') || ''

  const logout = () => {
    clearSession()
    navigate('/')
  }

  return (
    <div className="min-h-screen bg-[#fbf6f5]">
      <header className="sticky top-0 z-40 border-b border-rose-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Logo size="sm" to="/dashboard" />
          <div className="flex items-center gap-3">
            {actions}
            <LanguageSelector compact />
            <div className="hidden flex-col items-end leading-tight sm:flex">
              <span className="max-w-[200px] truncate text-xs text-slate-500">{email}</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-brand-700">
                {ROLE_KEY[role] ? t(ROLE_KEY[role]) : ROLE_LABEL[role] || role}
              </span>
            </div>
            <button onClick={logout} className="btn-outline btn-sm">
              <LogoutIcon className="h-4 w-4" />
              {t('common.logout')}
            </button>
          </div>
        </div>
      </header>

      <main className={`mx-auto w-full px-4 py-8 sm:px-6 ${widths[width]}`}>
        {/* Donation camp notifications - side scrolling */}
        <DonationCampNotifications />

        {back && (
          <Link
            to={back.to}
            className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 transition hover:text-brand-700"
          >
            ← {back.label}
          </Link>
        )}
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-slate-500">{subtitle}</p>}
        </div>
        {children}
      </main>
      <VoiceAssistant />
    </div>
  )
}
