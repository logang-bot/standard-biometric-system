import { es } from '@/strings/es'
import { momentInWords, timeSince, whenInWords } from './dates'
import type { Tone } from './systemStatus'
import type { Terminal } from './terminals'

export interface ShownConnection {
  tone: Tone
  text: string
  lastContact: string
}

/** How a terminal is, in words. When the page isn't up to date, what the
 *  server last said may no longer be true. */
export function shownConnection(terminal: Terminal, now: Date, isUpToDate: boolean): ShownConnection {
  const contact = new Date(terminal.lastContactAt)
  if (!isUpToDate) return { tone: 'unknown', text: es.terminals.unknown, lastContact: whenInWords(contact, now) }
  const lastContact = timeSince(contact, now)
  if (terminal.connected) return { tone: 'working', text: es.terminals.connected, lastContact }
  return { tone: 'waiting', text: es.terminals.disconnectedSince(momentInWords(contact, now)), lastContact }
}
