import { es } from '@/strings/es'
import { dateInWords, dayInBolivia, timeInBolivia } from './dates'

type Values = Record<string, unknown>

/** One change of the history, as the API gives it. */
export interface ActivityEntry {
  id: number
  happenedAt: string
  /** The name that they have now. */
  userName: string
  username: string
  action: string
  /** The name that what changed had at that moment. */
  subject: string | null
  before: Values | null
  after: Values | null
}

export interface ActivityPage {
  entries: ActivityEntry[]
  hasEarlier: boolean
}

export interface ShownEntry {
  time: string
  date: string
  sentence: string
  values: readonly string[]
}

type Texts = Record<string, string | undefined>

const { fields, value, actions, unknownAction } = es.history
const FIELDS: Texts = fields

const VALUES: Record<string, Texts | undefined> = {
  role: es.access.roles,
  status: es.terminals.statuses,
  active: { true: es.users.active, false: es.users.inactive },
}

/** A change in words. */
export function inWords({ happenedAt, action, subject, before, after }: ActivityEntry, now: Date): ShownEntry {
  const instant = new Date(happenedAt)
  return {
    time: timeInBolivia(instant),
    date: dateInWords(dayInBolivia(instant), now),
    sentence: actions[action]?.(subject ?? '') ?? unknownAction,
    values: before && after ? valuesInWords(before, after) : [],
  }
}

/** Only what had a value before and has another one now. */
function valuesInWords(before: Values, after: Values): string[] {
  return Object.keys(FIELDS).flatMap((field) => {
    const [from, to] = [valueInWords(field, before[field]), valueInWords(field, after[field])]
    return from && to ? [value(FIELDS[field]!, from, to)] : []
  })
}

function valueInWords(field: string, value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined
  return VALUES[field] ? VALUES[field][String(value)] : String(value)
}
