import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AuthLayout from '../components/AuthLayout'
import { BankIcon, ChevronRightIcon, DropIcon, HeartIcon, HospitalIcon } from '../components/icons'

const roles: { key: string; label: string; desc: string; icon: ReactNode }[] = [
  { key: 'patient', label: 'Patient', desc: 'Find blood fast and keep your records safe', icon: <DropIcon className="h-6 w-6" /> },
  { key: 'donor', label: 'Donor', desc: 'Register to donate and earn ranks', icon: <HeartIcon className="h-6 w-6" /> },
  { key: 'bloodbank', label: 'Blood bank', desc: 'Manage inventory and respond to requests', icon: <BankIcon className="h-6 w-6" /> },
  { key: 'hospital', label: 'Hospital', desc: 'Search patients and manage their records', icon: <HospitalIcon className="h-6 w-6" /> },
]

export default function Signup() {
  const navigate = useNavigate()
  const { t } = useTranslation()

  const roleLabels: Record<string, string> = {
    patient: t('auth.rolePatient'),
    donor: t('auth.roleDonor'),
    bloodbank: t('auth.roleBloodBank'),
    hospital: t('auth.roleHospital'),
  }

  return (
    <AuthLayout title={t('auth.registerTitle')} subtitle={t('auth.registerSubtitle')}>
      <div className="flex flex-col gap-3">
        {roles.map((role) => (
          <button
            key={role.key}
            onClick={() => navigate(`/signup/${role.key}`)}
            className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-brand-300 hover:shadow-md hover:shadow-brand-600/10"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              {role.icon}
            </span>
            <span className="flex-1">
              <span className="block font-semibold text-ink">{roleLabels[role.key] || role.label}</span>
              <span className="block text-sm text-slate-500">{role.desc}</span>
            </span>
            <ChevronRightIcon className="h-5 w-5 text-slate-300 transition group-hover:text-brand-600" />
          </button>
        ))}
      </div>

      <p className="mt-6 text-center text-sm text-slate-500">
        <button onClick={() => navigate('/login')} className="font-semibold text-brand-700 hover:underline">
          {t('auth.hasAccount')}
        </button>
      </p>
    </AuthLayout>
  )
}
