import { useCallback, useState } from 'react'
import type { MessageKind, MessageStatus } from './types'

/** A message sent from this browser, with what the server last said about it. */
export interface MyMessage {
  ref: string
  /** Phone or email it was sent with. The server asks for it next to the number. */
  contact: string
  kind: MessageKind
  subject: string
  body: string
  createdAt: string
  status: MessageStatus
  replies: { at: string; text: string }[]
  /** When the server was last asked. */
  checkedAt: number
}

const KEY = 'jehaz-my-messages'
const MOST = 50

function read(): MyMessage[] {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(x) ? x.filter((m) => m?.ref && m.contact && Array.isArray(m.replies)) : []
  } catch {
    return []
  }
}

/** The list lives in this browser only: nobody else can open it, and the server has no list to give. */
export function useMyMessages() {
  const [list, setList] = useState(read)
  /** Returns false when the browser does not allow keeping anything. */
  const change = useCallback((fn: (l: MyMessage[]) => MyMessage[]) => {
    // Read again: another tab may have added one.
    const next = fn(read()).slice(0, MOST)
    try {
      if (next.length) localStorage.setItem(KEY, JSON.stringify(next))
      else localStorage.removeItem(KEY)
    } catch {
      return false
    }
    setList(next)
    return true
  }, [])
  return [list, change] as const
}
