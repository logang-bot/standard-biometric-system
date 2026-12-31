export type PunchKind = 'entry' | 'exit' | 'break_out' | 'break_in' | 'overtime_in' | 'overtime_out' | 'other'

export type PunchMethod = 'password' | 'fingerprint' | 'card' | 'face' | 'other'

export interface Punch {
  id: number
  employeeNumber: string
  /** As the terminal sent it, without a time zone: `2026-12-28T08:33:10`. */
  localTime: string
  kind: PunchKind
  method: PunchMethod
  terminalName: string
}

/** The answer of `/api/punches`. It has no day when there are none left. */
export interface DayOfPunches {
  day: string | null
  punches: Punch[]
}

export interface ShownDay {
  day: string
  punches: Punch[]
  /** The ones that weren't there the last time. */
  newIds: ReadonlySet<number>
}

/** The days on screen after one was loaded, with the newest first. Only today
 *  is shown without punches. */
export function withLoadedDay(days: readonly ShownDay[], day: string, punches: Punch[]): ShownDay[] {
  const before = days.find((shown) => shown.day === day)
  const loaded = { day, punches, newIds: newIdsIn(punches, before) }
  return [...days.filter((shown) => shown !== before), loaded]
    .sort((one, other) => other.day.localeCompare(one.day))
    .filter((shown, position) => position === 0 || shown.punches.length > 0)
}

/** The first time a day is loaded, none of its punches is new. */
function newIdsIn(punches: readonly Punch[], before: ShownDay | undefined): ReadonlySet<number> {
  if (!before) return new Set()
  const known = new Set(before.punches.map(({ id }) => id))
  return new Set(punches.map(({ id }) => id).filter((id) => !known.has(id)))
}
