import { useEffect, useRef, useState } from 'react'
import { codeOf } from '@/lib/api'

/** The code of what went wrong, if anything did. */
export type Problem = string | undefined

interface Outcome {
  onSaved?: () => void
  /** Gives what is left to say in the form, if it stays open. */
  onProblem?: (problem: string) => Problem
}

const IDLE: { isSaving: boolean; problem: Problem } = { isSaving: false, problem: undefined }

/** Sends something one time for each time it is asked. When the answer arrives
 *  the form can already be closed, and then there is nobody to tell. */
export function useSave(outcome: Outcome) {
  const isOpen = useIsOpen()
  const [state, setState] = useState(IDLE)
  const setProblem = (problem: Problem) => setState({ isSaving: false, problem })
  const save = async (send: () => Promise<unknown>) => {
    if (state.isSaving) return
    setState({ isSaving: true, problem: undefined })
    const problem = await send().then(() => undefined, codeOf)
    if (isOpen.current) setProblem(tellOutcome(problem, outcome))
  }
  return { ...state, setProblem, save }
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

function tellOutcome(problem: Problem, { onSaved, onProblem }: Outcome): Problem {
  if (!problem) onSaved?.()
  return problem && onProblem ? onProblem(problem) : problem
}
