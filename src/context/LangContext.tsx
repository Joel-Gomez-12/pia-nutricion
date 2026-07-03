import { createContext, useContext, useState, ReactNode } from 'react'
import { type Lang, type TKey, createTranslator } from '../lib/i18n'

interface LangContextValue {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: TKey) => string
}

const LangContext = createContext<LangContextValue | null>(null)

function getInitialLang(): Lang {
  const stored = localStorage.getItem('pia_lang')
  if (stored === 'en' || stored === 'es') return stored
  const browser = navigator.language.startsWith('en') ? 'en' : 'es'
  return browser
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(getInitialLang)

  function setLang(newLang: Lang) {
    setLangState(newLang)
    localStorage.setItem('pia_lang', newLang)
  }

  const t = createTranslator(lang)

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  )
}

export function useLang() {
  const ctx = useContext(LangContext)
  if (!ctx) throw new Error('useLang must be inside LangProvider')
  return ctx
}
