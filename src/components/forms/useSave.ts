import { useEffect, useRef, useState } from 'react'
import { codeOf } from '@/lib/api'
import { useForAWhile } from '@/lib/useForAWhile'

/** The code of what went wrong, if anything did. */
export type Problem = string | undefined

export const MUST_WAIT = 'too_many_attempts'

/** The server refuses everything meanwhile, so nothing is sent. */
const WAIT_MS = 30_000

interface Outcome {
  /** Only if the form is still open. */
  onSaved?: () => void
  /** Gives what is left to say in the form, if it stays open. */
  onProblem?: (problem: string) => Problem
}

/** Sends something one time for each time it is asked. When the answer arrives
 *  the form can already be closed, and then there is nobody to tell. */
export function useSave(outcome: Outcome) {
  const isOpen = useIsOpen()
  const { isSaving, whileSaving } = useSaving()
  const { setProblem, ...shown } = useShownProblem()
  const save = async (send: () => Promise<unknown>) => {
    if (isSaving || shown.isWaiting) return
    setProblem(undefined)
    const problem = await whileSaving(() => problemOf(send))
    if (isOpen.current) setProblem(tellOutcome(problem, outcome))
  }
  return { ...shown, isSaving, setProblem, save }
}

function useIsOpen() {
  const isOpen = useRef(false)
  useEffect(() => {
    isOpen.current = true
    return () => {
      isOpen.current = false
    }
  }, [])
  return isOpen
}

function useSaving() {
  const [isSaving, setSaving] = useState(false)
  const whileSaving = async (send: () => Promise<Problem>) => {
    setSaving(true)
    const problem = await send()
    setSaving(false)
    return problem
  }
  return { isSaving, whileSaving }
}

/** Having to wait is said for as long as it lasts, and not after. */
function useShownProblem() {
  const [last, setLast] = useState<Problem>()
  const { isTrue: isWaiting, start: wait, stop: stopWaiting } = useForAWhile(WAIT_MS)
  const setProblem = (problem: Problem) => {
    if (problem === MUST_WAIT) wait()
    setLast(problem === MUST_WAIT ? undefined : problem)
  }
  return { problem: isWaiting ? MUST_WAIT : last, isWaiting, stopWaiting, setProblem }
}

const problemOf = (send: () => Promise<unknown>): Promise<Problem> => send().then(() => undefined, codeOf)

function tellOutcome(problem: Problem, { onSaved, onProblem }: Outcome): Problem {
  if (!problem) onSaved?.()
  return problem && onProblem ? onProblem(problem) : problem
}
