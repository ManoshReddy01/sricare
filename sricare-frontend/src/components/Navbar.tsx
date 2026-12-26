import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Logo from './Logo'
import LanguageSelector from './LanguageSelector'
import { SearchIcon } from './icons'

export default function Navbar() {
  const navigate = useNavigate()
  const { t } = useTranslation()

  const links: [string, string][] = [
    [t('nav.home'), '#home'],
    [t('nav.about'), '#about'],
    [t('nav.howItWorks'), '#how'],
    [t('nav.features'), '#features'],
    [t('nav.contact'), '#contact'],
  ]

  return (
    <header className="absolute inset-x-0 top-0 z-30">
      <div className="mx-auto flex max-w-[1536px] items-center justify-between px-5 py-5 sm:px-8 lg:px-[4.4%] lg:py-7">
        <Logo />

        <nav className="hidden items-center gap-7 text-[15px] font-medium text-ink md:flex lg:gap-7 lg:rounded-full lg:bg-white/90 lg:px-7 lg:py-2.5 lg:shadow-sm lg:shadow-rose-100 2xl:gap-10 2xl:bg-transparent 2xl:p-0 2xl:shadow-none">
          {links.map(([label, href], i) => (
            <a
              key={href}
              href={href}
              className={`relative pb-1 transition hover:text-brand-600 ${
                i === 0 ? 'text-brand-600' : ''
              }`}
            >
              {label}
              {i === 0 && (
                <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-brand-600" />
              )}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="hidden sm:block">
            <LanguageSelector compact />
          </div>
          <button
            aria-label="Find blood"
            onClick={() => navigate('/request-blood')}
            className="hidden h-10 w-10 items-center justify-center rounded-full text-ink transition hover:bg-white/10 sm:flex lg:text-white"
          >
            <SearchIcon className="h-6 w-6" />
          </button>
          <button
            onClick={() => navigate('/login')}
            className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-brand-700 shadow-md transition hover:bg-brand-50 sm:px-6 lg:border-white"
          >
            {t('common.login')}
          </button>
          <button
            onClick={() => navigate('/signup')}
            className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-brand-700 sm:px-6"
          >
            {t('common.register')}
          </button>
        </div>
      </div>
    </header>
  )
}
