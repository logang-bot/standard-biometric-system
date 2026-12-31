import { useEffect, useState } from 'react'
import { dayInBolivia } from './dates'

const SECOND_MS = 1000

/** The time, updated every second. Only for what shows how long ago something
 *  was, because it renders again each time. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => everySecond(() => setNow(new Date())), [])
  return now
}

/** The day in Bolivia. It renders again only when the day changes. */
export function useToday(): string {
  const [today, setToday] = useState(() => dayInBolivia(new Date()))
  useEffect(() => everySecond(() => setToday(dayInBolivia(new Date()))), [])
  return today
}

function everySecond(action: () => void): () => void {
  const timer = setInterval(action, SECOND_MS)
  return () => clearInterval(timer)
}
