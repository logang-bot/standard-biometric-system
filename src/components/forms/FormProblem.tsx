import { Message } from '@/components/Message'
import { es } from '@/strings/es'
import type { Problem } from './useSave'

export const MUST_WAIT = 'too_many_attempts'

/** The server refuses everything meanwhile, so nothing is sent. */
export const WAIT_MS = 30_000

/** What went wrong with the whole form, right above its buttons. */
export function FormProblem({ problem, failed }: { problem: Problem; failed: string }) {
  if (!problem) return null
  if (problem === MUST_WAIT) return <Message tone="waiting">{es.errors.too_many_attempts}</Message>
  return <Message tone="failed">{failed}</Message>
}
