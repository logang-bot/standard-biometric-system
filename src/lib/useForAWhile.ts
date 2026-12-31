import { useCallback, useEffect, useState } from 'react'

/** Something that is true only for a time. Starting it again starts the time
 *  again. */
export function useForAWhile(ms: number, startsTrue = false) {
  const [round, setRound] = useState(startsTrue ? 1 : 0)
  useEffect(() => {
    if (round === 0) return
    const timer = setTimeout(() => setRound(0), ms)
    return () => clearTimeout(timer)
  }, [round, ms])
  const start = useCallback(() => setRound((before) => before + 1), [])
  const stop = useCallback(() => setRound(0), [])
  return { isTrue: round > 0, start, stop }
}
