import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { locales, type Language } from './locale.ts'
import mark from '../brand.svg'

const key = 'cashify.language'
const LocaleContext = createContext(locales.fa)
const ChangeContext = createContext<(language: Language) => void>(() => {})
export const useLocale = () => useContext(LocaleContext)

export function preference(name: string) {
  try {
    return localStorage.getItem(name)
  } catch {
    return null
  }
}

export function motionPreference() {
  const value = preference('cashify.motion')
  return value === null ? !matchMedia('(prefers-reduced-motion: reduce)').matches : value === 'on'
}

function valid(value: string | null): value is Language {
  return value === 'fa' || value === 'en'
}

const choices = ['fa', 'en'] as const
const names = { fa: 'فارسی', en: 'English' }

export function LanguageSwitch() {
  const { language, t } = useLocale()
  const change = useContext(ChangeContext)
  return (
    <div className="language-switch" role="group" aria-label={t.language} dir="ltr">
      {choices.map((code) => (
        <button key={code} type="button" data-language={code} title={names[code]}
          aria-pressed={language === code} onClick={() => change(code)}>
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  )
}

export function LanguageGate({ children, planet }: { children: ReactNode; planet: ReactNode }) {
  const [language, setLanguage] = useState<Language | null>(() => {
    const saved = preference(key)
    return valid(saved) ? saved : null
  })
  const [unsaved, setUnsaved] = useState(false)
  const locale = locales[language ?? 'fa']

  useLayoutEffect(() => {
    document.documentElement.lang = locale.language
    document.documentElement.dir = locale.dir
  }, [locale])

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === key && valid(event.newValue)) {
        setLanguage(event.newValue)
        setUnsaved(false)
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  const choose = (code: Language) => {
    try {
      localStorage.setItem(key, code)
      setUnsaved(false)
    } catch {
      setUnsaved(true)
    }
    setLanguage(code)
  }

  if (!language) return (
    <main className={'language-welcome' + (motionPreference() ? '' : ' still')}>
      <section className="language-card" aria-labelledby="language-title">
        <div className="language-art">{planet}</div>
        <div className="language-content">
          <div className="language-brand" dir="ltr" lang="en">
            <img src={mark} alt="" />
            <div><b>Cashify</b><small>Your Personal Cash App</small></div>
          </div>
          <h1 id="language-title">زبان برنامه رو انتخاب کن</h1>
          <p lang="en" dir="ltr">Choose your language</p>
          <div className="language-choices" dir="ltr">
            {choices.map((code) => (
              <button type="button" key={code} data-language={code} onClick={() => choose(code)}>
                <b>{code.toUpperCase()}</b><span aria-hidden="true">|</span>
                <span lang={code} dir={locales[code].dir}>{names[code]}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  )

  return (
    <LocaleContext.Provider value={locale}>
      <ChangeContext.Provider value={choose}>
        {children}
        {unsaved && <div className="toast preference-error" role="alert">
          {locale.text('زبان فقط برای این اجرا عوض شد. ذخیرهٔ تنظیمات ممکن نشد.', 'Language changed for this session only. Couldn’t save preferences.')}
          <button type="button" className="link" onClick={() => choose(language)}>{locale.t.retry}</button>
          <button type="button" className="link" onClick={() => setUnsaved(false)}>{locale.t.close}</button>
        </div>}
      </ChangeContext.Provider>
    </LocaleContext.Provider>
  )
}
