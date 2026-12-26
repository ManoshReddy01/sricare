import { useState, useEffect } from 'react'
import type { ReactNode } from 'react'
import i18n from '../i18n/i18n'
import { LanguageContext } from './languageContextDef'
import type { Language } from './languageContextDef'

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('sricare_language')
    return (saved as Language) || 'en'
  })

  const setLanguage = (lang: Language) => {
    setLanguageState(lang)
    localStorage.setItem('sricare_language', lang)
    i18n.changeLanguage(lang)
  }

  useEffect(() => {
    i18n.changeLanguage(language)
  }, [language])

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  )
}
