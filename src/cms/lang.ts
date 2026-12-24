import { createContext, useContext } from 'react'
import type { Lang } from './types'

/** Language of the public page being shown. The dashboard itself is always Arabic. */
export const LangCtx = createContext<Lang>('ar')
export const useLang = () => useContext(LangCtx)

/** Picks the wording for the page's language. */
export function useSay() {
  const en = useLang() === 'en'
  return (arabic: string, english: string) => (en ? english : arabic)
}

/** Inner pages live at `#/news`, their English side at `#/en/news`. */
export const innerBase = (lang: Lang) => (lang === 'en' ? '#/en' : '#')
export const useBase = () => innerBase(useLang())
