import { createContext, useContext } from 'react'
import type { Owned } from '../cms/permissions'
import type { Action, Module, Person, Session, Term } from '../cms/types'

export interface AdminCtx {
  session: Session
  can: (m: Module, a: Action, record?: Owned) => boolean
  nameOf: (userId: string) => string
  /** Everybody, deactivated accounts included; pick lists offer only the active ones. */
  people: Person[]
  terms: Term[]
  termName: (id: string) => string
  refreshShared: () => void
  /** The site has an English side and the server can store it, so every Arabic text needs its English. */
  english: boolean
  toast: (text: string, tone?: 'ok' | 'bad') => void
  /** Resolves to false when cancelled, otherwise to the typed note (or true when none is asked for). */
  ask: (o: AskOptions) => Promise<string | boolean>
}
export interface AskOptions {
  title: string
  body?: string
  confirm: string
  danger?: boolean
  note?: { label: string; required?: boolean }
  /** Asks for a Tripoli date and time instead of a note; resolves to a UTC ISO string. */
  when?: { label: string }
}
export const Ctx = createContext<AdminCtx | null>(null)
export const useAdmin = () => {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAdmin outside provider')
  return c
}
