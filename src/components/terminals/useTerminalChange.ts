import { useEffect, useRef, useState } from 'react'
import { useAppData } from '@/components/useAppData'
import { useConnection } from '@/components/useConnection'
import { ApiError } from '@/lib/api'
import type { Terminal } from '@/lib/terminals'

const SOMEONE_ELSE_WAS_FIRST = ['terminal_status_changed', 'not_found']

export interface Outcome {
  onSaved: () => void
  onAlreadyChanged: () => void
}

/** The code of what went wrong, if anything did. */
type Problem = string | undefined

/** Approves or blocks a terminal, one time for each time it is asked. */
export function useTerminalChange(outcome: Outcome) {
  const send = useSend()
  const [state, setState] = useState<{ isSaving: boolean; problem: Problem }>({ isSaving: false, problem: undefined })
  const setProblem = (problem: Problem) => setState({ isSaving: false, problem })
  const save = async (path: string, body?: unknown) => {
    if (state.isSaving) return
    setState({ isSaving: true, problem: undefined })
    await send({ path, body }, (problem) => setProblem(tellOutcome(problem, outcome)))
  }
  return { ...state, setProblem, save }
}

/** Gives what is left to say in the dialog, if it stays open. */
function tellOutcome(problem: Problem, { onSaved, onAlreadyChanged }: Outcome): Problem {
  if (!problem) onSaved()
  else if (SOMEONE_ELSE_WAS_FIRST.includes(problem)) onAlreadyChanged()
  else return problem
}

/** The answer changes the list even if the dialog was closed meanwhile, but
 *  then there is nobody to tell. */
function useSend() {
  const { api } = useConnection()
  const { changeTerminal } = useAppData()
  const isOpen = useIsOpen()
  return async ({ path, body }: { path: string; body: unknown }, tell: (problem: Problem) => void) => {
    const problem = await api.post<Terminal>(path, body).then(changeTerminal, codeOf)
    if (isOpen.current) tell(problem ?? undefined)
  }
}

const codeOf = (error: unknown) => (error instanceof ApiError ? error.code : 'unknown')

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
