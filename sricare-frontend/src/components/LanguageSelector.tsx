import { useTranslation } from 'react-i18next'
import { useLanguage } from '../context/useLanguage'
import { GlobeIcon } from './icons'

export default function LanguageSelector({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()
  const { language, setLanguage } = useLanguage()

  const languages: { code: 'en' | 'hi' | 'te'; name: string; native: string }[] = [
    { code: 'en', name: t('common.english'), native: 'English' },
    { code: 'hi', name: t('common.hindi'), native: 'हिंदी' },
    { code: 'te', name: t('common.telugu'), native: 'తెలుగు' },
  ]

  return (
    <div className="flex items-center gap-1.5">
      <GlobeIcon className="h-4 w-4 shrink-0 text-slate-500" />
      {!compact && <span className="text-xs text-slate-500">{t('common.language')}: </span>}
      <select
        value={language}
        onChange={(e) => setLanguage(e.target.value as 'en' | 'hi' | 'te')}
        className="rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-ink shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        aria-label={t('common.language')}
      >
        {languages.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.native}
          </option>
        ))}
      </select>
    </div>
  )
}
