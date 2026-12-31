import { es } from '@/strings/es'

/** Every way of writing a date or a time. They are always the ones of Bolivia,
 *  whatever the time zone of the PC. A day is written `2026-12-28`. */

const BOLIVIA = 'America/La_Paz'
const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: BOLIVIA, dateStyle: 'short' })
const timeFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: BOLIVIA, timeStyle: 'short' })
const wordsFormat = new Intl.DateTimeFormat('es-BO', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })

/** The time of a punch, as the terminal sent it. It doesn't become a `Date`,
 *  so that no time zone can move it. */
export function timeOf(localTime: string): string {
  return localTime.slice(11, 16)
}

export function dayInBolivia(instant: Date): string {
  return dayFormat.format(instant)
}

export function timeInBolivia(instant: Date): string {
  return timeFormat.format(instant)
}

export function dateInWords(day: string, now: Date): string {
  const parts = wordsFormat.formatToParts(new Date(`${day}T00:00:00Z`))
  const part = (type: string) => parts.find((one) => one.type === type)!.value
  const date = es.dates.date(part('weekday'), part('day'), part('month'))
  const year = day.slice(0, 4)
  return year === dayInBolivia(now).slice(0, 4) ? date : es.dates.withYear(date, year)
}

/** For example `las 14:05`, or with its date when it wasn't today. */
export function momentInWords(instant: Date, now: Date): string {
  return withDateUnlessToday(instant, now, es.dates.time)
}

/** The same, to say when something happened: `a las 14:05`. */
export function whenInWords(instant: Date, now: Date): string {
  return withDateUnlessToday(instant, now, es.dates.atTime)
}

function withDateUnlessToday(instant: Date, now: Date, today: (time: string) => string): string {
  const [day, time] = [dayInBolivia(instant), timeInBolivia(instant)]
  return day === dayInBolivia(now) ? today(time) : es.dates.dateAndTime(dateInWords(day, now), time)
}

export function timeSince(instant: Date, now: Date): string {
  const elapsed = Math.max(0, now.getTime() - instant.getTime())
  if (elapsed < MINUTE) return es.dates.secondsAgo(Math.floor(elapsed / SECOND))
  if (elapsed < HOUR) return es.dates.minutesAgo(Math.floor(elapsed / MINUTE))
  if (elapsed < DAY) return es.dates.hoursAgo(Math.floor(elapsed / HOUR))
  return es.dates.daysAgo(Math.floor(elapsed / DAY))
}

export function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
