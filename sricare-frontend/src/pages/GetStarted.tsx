import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Navbar from '../components/Navbar'
import HeroArt from '../components/HeroArt'
import Logo from '../components/Logo'
import VoiceAssistant from '../components/VoiceAssistant'
import DonationCampNotifications from '../components/DonationCampNotifications'
import { API_BASE } from '../config'
import {
  ArrowRightIcon,
  BankIcon,
  BellIcon,
  CalendarIcon,
  ChevronRightIcon,
  DropIcon,
  FileIcon,
  GlobeIcon,
  HeartIcon,
  HospitalIcon,
  MapIcon,
  MedalIcon,
  MicIcon,
  MouseIcon,
  PlusCircleIcon,
  SearchIcon,
  ShieldCheckIcon,
  UserIcon,
  UsersIcon,
} from '../components/icons'

// The drop artwork is public/hero-art.png (cropped from the design).
// Set this to null to use the simpler built-in SVG illustration instead.
const HERO_IMAGE: string | null = '/hero-art.png'

interface Stats {
  donors: number
  bloodBanks: number
  hospitals: number
  donations: number
}

function StatItem({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  return (
    <div className="flex items-center gap-3 min-[1400px]:px-4 min-[1400px]:first:pl-0 min-[1400px]:[&:not(:first-child)]:border-l min-[1400px]:[&:not(:first-child)]:border-slate-200">
      <span className="text-brand-600">{icon}</span>
      <div className="leading-tight">
        <p className="text-xl font-semibold text-ink sm:text-2xl">{value}</p>
        <p className="whitespace-nowrap text-xs text-slate-500 sm:text-sm min-[1400px]:text-[13px]">{label}</p>
      </div>
    </div>
  )
}

function FeatureCard({
  icon,
  title,
  text,
  onClick,
}: {
  icon: ReactNode
  title: string
  text: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="group relative rounded-2xl border border-slate-200/80 bg-white/90 p-5 text-left shadow-sm shadow-slate-200/70 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-brand-600/10"
    >
      <span className="mb-4 block text-brand-600">{icon}</span>
      <p className="font-semibold text-ink">{title}</p>
      <p className="mt-1 pr-9 text-sm leading-snug text-slate-500">{text}</p>
      <span className="absolute bottom-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
        <ChevronRightIcon className="h-4 w-4" />
      </span>
    </button>
  )
}

export default function GetStarted() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    fetch(`${API_BASE}/api/stats`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data && setStats(data))
      .catch(() => {})
  }, [])

  const show = (n: number | undefined) => (n === undefined ? '—' : n.toLocaleString('en-IN'))

  return (
    <div className="bg-white">
      {/* ---------------- HERO ---------------- */}
      <section id="home" className="relative overflow-hidden bg-[radial-gradient(ellipse_at_20%_0%,#fff1f2_0%,#ffffff_55%)]">
        <Navbar />

        <div className="relative mx-auto max-w-[1536px]">
          <div className="relative z-10 px-5 pb-10 pt-28 sm:px-8 lg:min-h-[745px] lg:w-[54%] lg:px-0 lg:pl-[4.7%] lg:pt-[8.6rem]">
            <p className="text-sm font-medium uppercase leading-7 tracking-[0.32em] text-slate-500">
              A small drop
              <br />
              <span className="inline-flex items-center gap-3">
                A brighter tomorrow
                <span className="hidden h-px w-14 bg-brand-300 sm:block" />
              </span>
            </p>

            <h1 className="mt-6 text-[clamp(2.6rem,4.7vw,4.5rem)] font-extrabold leading-[1.05] tracking-tight text-ink">
              {t('landing.heroTitle')}
            </h1>

            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">
              {t('landing.heroSubtitle')}
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                onClick={() => navigate('/request-blood')}
                className="inline-flex items-center gap-2.5 rounded-full bg-brand-600 px-5 py-3 text-sm font-medium text-white shadow-lg shadow-brand-600/30 transition hover:bg-brand-700 min-[1400px]:gap-3 min-[1400px]:px-7 min-[1400px]:py-3.5 min-[1400px]:text-[15px]"
              >
                <SearchIcon className="h-5 w-5" />
                {t('landing.findBlood')}
                <ArrowRightIcon className="h-4 w-4" />
              </button>
              <button
                onClick={() => navigate('/signup/donor')}
                className="inline-flex items-center gap-2.5 rounded-full border border-rose-100 bg-white px-5 py-3 text-sm font-medium text-brand-700 shadow-md shadow-rose-100 transition hover:shadow-lg min-[1400px]:gap-3 min-[1400px]:px-6 min-[1400px]:py-3.5 min-[1400px]:text-[15px]"
              >
                <UserIcon className="h-5 w-5" />
                {t('landing.becomeDonor')}
                <ArrowRightIcon className="h-4 w-4" />
              </button>
              <button
                onClick={() => navigate('/signup/patient')}
                className="inline-flex items-center gap-2.5 rounded-full border border-rose-100 bg-white px-5 py-3 text-sm font-medium text-brand-700 shadow-md shadow-rose-100 transition hover:shadow-lg min-[1400px]:gap-3 min-[1400px]:px-6 min-[1400px]:py-3.5 min-[1400px]:text-[15px]"
              >
                <PlusCircleIcon className="h-5 w-5" />
                {t('nav.requestBlood')}
                <ArrowRightIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-5 sm:max-w-md min-[1400px]:flex min-[1400px]:max-w-none">
              <StatItem icon={<UsersIcon className="h-8 w-8" />} value={show(stats?.donors)} label={t('landing.statsDonors')} />
              <StatItem icon={<BankIcon className="h-8 w-8" />} value={show(stats?.bloodBanks)} label={t('landing.statsBanks')} />
              <StatItem icon={<HospitalIcon className="h-8 w-8" />} value={show(stats?.hospitals)} label={t('landing.statsHospitals')} />
              <StatItem icon={<HeartIcon className="h-8 w-8" />} value={show(stats?.donations)} label={t('landing.statsDonations')} />
            </div>

            <div className="relative mt-10 hidden lg:block">
              <p className="font-script text-[2.6rem] leading-[1.05] text-brand-600 -rotate-6">
                Donate Blood
                <br />
                <span className="ml-8">Share Life</span>
              </p>
              <svg
                viewBox="0 0 700 90"
                className="pointer-events-none absolute left-40 top-3 w-[640px]"
                aria-hidden="true"
              >
                <path
                  d="M0 60C90 70 160 20 290 22C400 24 520 52 700 0"
                  fill="none"
                  stroke="#d10f1f"
                  strokeWidth="1.4"
                />
              </svg>
            </div>
          </div>

          <div className="relative z-0 mt-6 lg:absolute lg:right-0 lg:top-0 lg:mt-0 lg:w-[51.5%]">
            <HeroArt imageSrc={HERO_IMAGE} />
          </div>
        </div>
      </section>

      {/* ---------------- QUICK LINKS ---------------- */}
      <section className="bg-gradient-to-b from-white to-rose-50/40 pb-6 pt-8">
        <div className="mx-auto grid max-w-[1536px] gap-4 px-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-5 lg:px-[4.7%]">
          <FeatureCard
            icon={<DropIcon className="h-9 w-9" />}
            title="Search Blood"
            text="Find blood banks with stock near you, ranked by distance."
            onClick={() => navigate('/request-blood')}
          />
          <FeatureCard
            icon={<UsersIcon className="h-9 w-9" />}
            title="Find Donors"
            text="Get matched with eligible donors close to your location."
            onClick={() => navigate('/request-blood')}
          />
          <FeatureCard
            icon={<HospitalIcon className="h-9 w-9" />}
            title="For Hospitals"
            text="Search patients by name or village and manage their records."
            onClick={() => navigate('/signup/hospital')}
          />
          <FeatureCard
            icon={<BankIcon className="h-9 w-9" />}
            title="For Blood Banks"
            text="Add or remove stock and get alerts when it needs updating."
            onClick={() => navigate('/signup/bloodbank')}
          />
          <FeatureCard
            icon={<ShieldCheckIcon className="h-9 w-9" />}
            title="Secure Records"
            text="Prescriptions, reports and bills kept safely in one place."
            onClick={() => navigate('/signup/patient')}
          />
        </div>

        <div className="mx-auto mt-8 flex max-w-[1536px] items-center justify-between px-5 text-slate-500 sm:px-8 lg:px-[4.7%]">
          <a href="#about" className="hidden items-center gap-3 text-sm sm:flex">
            <MouseIcon className="h-9 w-9 text-ink" />
            Scroll Down
          </a>
          <p className="mx-auto flex items-center gap-5 text-center text-xs font-medium uppercase tracking-[0.25em] sm:text-[13px]">
            <span className="hidden h-px w-24 bg-slate-300 md:block" />
            Every drop counts, every minute matters
            <span className="hidden h-px w-24 bg-slate-300 md:block" />
          </p>
          <span className="hidden w-24 sm:block" />
        </div>
      </section>

      {/* ---------------- SLIDING DONATION CAMPS ---------------- */}
      <section className="mx-auto max-w-[1536px] px-5 pt-10 sm:px-8 lg:px-[4.7%]">
        <DonationCampNotifications />
      </section>

      {/* ---------------- ABOUT ---------------- */}
      <section id="about" className="scroll-mt-4 px-5 py-20 sm:px-8 lg:px-[4.7%]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="section-title">{t('landing.aboutTitle')}</p>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t('landing.aboutSubtitle')}
            </h2>
            <p className="mt-4 leading-relaxed text-slate-600">
              {t('landing.aboutDesc')}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              ['Live stock', 'Blood banks keep unit counts current, and get nudged when they fall behind.'],
              ['Nearest first', 'Banks and donors are ranked together by real distance from the patient.'],
              ['Donor ranks', 'Bronze, Silver and Gold badges recognise people who donate regularly.'],
              ['Health records', 'Hospitals add prescriptions and reports; patients can read them anytime.'],
            ].map(([t, d]) => (
              <div key={t} className="card p-5">
                <p className="font-semibold text-ink">{t}</p>
                <p className="mt-1 text-sm leading-snug text-slate-500">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- HOW IT WORKS ---------------- */}
      <section id="how" className="scroll-mt-4 bg-brand-950 px-5 py-20 text-white sm:px-8 lg:px-[4.7%]">
        <div className="mx-auto max-w-6xl">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand-300">{t('landing.howItWorks')}</p>
          <h2 className="max-w-xl text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {t('landing.howTitle')}
          </h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              ['01', t('landing.step1Title'), t('landing.step1Desc')],
              ['02', t('landing.step2Title'), t('landing.step2Desc')],
              ['03', t('landing.step3Title'), t('landing.step3Desc')],
            ].map(([n, tText, d]) => (
              <div key={n} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <p className="font-script text-4xl text-brand-300">{n}</p>
                <p className="mt-3 text-lg font-semibold">{tText}</p>
                <p className="mt-1 text-sm leading-relaxed text-white/70">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- FEATURES ---------------- */}
      <section id="features" className="scroll-mt-4 px-5 py-20 sm:px-8 lg:px-[4.7%]">
        <div className="mx-auto max-w-6xl">
          <p className="section-title">{t('landing.featuresTitle')}</p>
          <h2 className="max-w-xl text-3xl font-extrabold tracking-tight sm:text-4xl">
            {t('landing.featuresSubtitle')}
          </h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              [<MapIcon key="m" className="h-7 w-7" />, t('landing.featureMap'), t('landing.featureMapDesc')],
              [<BellIcon key="b" className="h-7 w-7" />, t('landing.featureAlerts'), t('landing.featureAlertsDesc')],
              [<MedalIcon key="d" className="h-7 w-7" />, t('landing.featureRanking'), t('landing.featureRankingDesc')],
              [<FileIcon key="f" className="h-7 w-7" />, t('landing.featureRecords'), t('landing.featureRecordsDesc')],
              [<HospitalIcon key="h" className="h-7 w-7" />, t('landing.featureHospital'), t('landing.featureHospitalDesc')],
              [<ShieldCheckIcon key="s" className="h-7 w-7" />, t('landing.featureAccess'), t('landing.featureAccessDesc')],
              [<GlobeIcon key="g" className="h-7 w-7" />, t('landing.featureMultilingual'), t('landing.featureMultilingualDesc')],
              [<CalendarIcon key="c" className="h-7 w-7" />, t('landing.featureCamps'), t('landing.featureCampsDesc')],
              [<MicIcon key="v" className="h-7 w-7" />, t('landing.featureVoice'), t('landing.featureVoiceDesc')],
            ].map(([icon, titleText, d], i) => (
              <div key={i} className="card p-6">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  {icon}
                </span>
                <p className="mt-4 font-semibold text-ink">{titleText as string}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">{d as string}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- CONTACT / FOOTER ---------------- */}
      <footer id="contact" className="scroll-mt-4 border-t border-slate-200 bg-rose-50/40 px-5 py-14 sm:px-8 lg:px-[4.7%]">
        <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-3">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-500">
              A web-based blood donor and patient management system. Every drop counts, every minute matters.
            </p>
          </div>
          <div>
            <p className="font-semibold text-ink">Get started</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-500">
              <li><button className="hover:text-brand-700" onClick={() => navigate('/signup/donor')}>Become a donor</button></li>
              <li><button className="hover:text-brand-700" onClick={() => navigate('/signup/patient')}>Register as a patient</button></li>
              <li><button className="hover:text-brand-700" onClick={() => navigate('/signup/bloodbank')}>Register a blood bank</button></li>
              <li><button className="hover:text-brand-700" onClick={() => navigate('/signup/hospital')}>Register a hospital</button></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-ink">Contact</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-500">
              <li>sricare.support@example.com</li>
              <li>Replace this with your own contact details</li>
            </ul>
          </div>
        </div>
        <p className="mx-auto mt-10 max-w-6xl border-t border-slate-200 pt-6 text-xs text-slate-400">
          © 2026 SriCare. Final year project.
        </p>
      </footer>

      <VoiceAssistant />
    </div>
  )
}
