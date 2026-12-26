import { useNavigate, useParams } from 'react-router-dom'
import Logo from '../components/Logo'
import DonorForm from '../components/DonorForm'
import PatientForm from '../components/PatientForm'
import HospitalForm from '../components/HospitalForm'
import BloodBankForm from '../components/BloodBankForm'

export default function SignupForm() {
  const { role } = useParams()
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-gradient-to-b from-rose-50 via-white to-white">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <button
          onClick={() => navigate('/signup')}
          className="text-sm font-medium text-slate-500 transition hover:text-brand-700"
        >
          ← Choose a different role
        </button>
      </header>
      <main className="px-4 pb-16 pt-4">
        {role === 'donor' && <DonorForm />}
        {role === 'patient' && <PatientForm />}
        {role === 'hospital' && <HospitalForm />}
        {role === 'bloodbank' && <BloodBankForm />}
      </main>
    </div>
  )
}
