import { useEffect, useRef } from 'react'

const MINUTE_MS = 60_000
export const LONGEST_IDLE_MS = 15 * MINUTE_MS
const LOOK_EVERY_MS = 10_000

/** What counts as using the application. Moving the mouse doesn't. */
const USES = ['pointerdown', 'keydown', 'wheel', 'scroll'] as const

/** Calls back once if nobody uses the application for 15 minutes. */
export function useIdle(isWatching: boolean, onIdle: () => void): void {
  const tell = useRef(onIdle)
  useEffect(() => {
    tell.current = onIdle
  }, [onIdle])
  useEffect(() => (isWatching ? watchUse(() => tell.current()) : undefined), [isWatching])
}

/** It looks before counting a new use. The other way round, the click that
 *  wakes the PC would keep the session. */
function watchUse(onIdle: () => void): () => void {
  let lastUse = Date.now()
  const isIdle = () => Date.now() - lastUse >= LONGEST_IDLE_MS
  const look = () => isIdle() && onIdle()
  const use = (event: Event) => {
    if (isIdle()) event.stopPropagation()
    look()
    lastUse = Date.now()
  }
  const stops = [callEvery(LOOK_EVERY_MS, look), listenToUse(use)]
  return () => stops.forEach((stop) => stop())
}

function callEvery(ms: number, action: () => void): () => void {
  const timer = setInterval(action, ms)
  return () => clearInterval(timer)
}

/** Before anything on the page, even what doesn't let the event go on. */
function listenToUse(use: (event: Event) => void): () => void {
  USES.forEach((name) => window.addEventListener(name, use, { capture: true, passive: true }))
  return () => USES.forEach((name) => window.removeEventListener(name, use, { capture: true }))
}
