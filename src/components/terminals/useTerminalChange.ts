import { useSave } from '@/components/forms/useSave'
import { useAppData } from '@/components/useAppData'
import { useConnection } from '@/components/useConnection'
import type { Terminal } from '@/lib/terminals'

const SOMEONE_ELSE_WAS_FIRST = ['terminal_status_changed', 'not_found']

export interface Outcome {
  onSaved: () => void
  onAlreadyChanged: () => void
}

/** Approves or blocks a terminal. The answer changes the list even if the
 *  dialog was closed meanwhile. */
export function useTerminalChange({ onSaved, onAlreadyChanged }: Outcome) {
  const { api } = useConnection()
  const { changeTerminal } = useAppData()
  const onProblem = (problem: string) => {
    if (!SOMEONE_ELSE_WAS_FIRST.includes(problem)) return problem
    onAlreadyChanged()
  }
  const { save, ...state } = useSave({ onSaved, onProblem })
  const change = (path: string, body?: unknown) => save(() => api.post<Terminal>(path, body).then(changeTerminal))
  return { ...state, change }
}
