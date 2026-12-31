import { Message } from '@/components/Message'
import { es } from '@/strings/es'
import { MUST_WAIT, type Problem } from './useSave'

/** What went wrong with the whole form, right above its buttons. */
export function FormProblem({ problem, failed }: { problem: Problem; failed: string }) {
  if (!problem) return null
  if (problem === MUST_WAIT) return <Message tone="waiting">{es.errors.too_many_attempts}</Message>
  return <Message tone="failed">{failed}</Message>
}
