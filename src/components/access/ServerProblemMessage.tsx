import { Message } from '@/components/Message'
import type { ServerProblem } from '@/components/useServerProblem'

/** The same words as in Estado del sistema. */
export function ServerProblemMessage({ problem: { tone, title, help } }: { problem: ServerProblem }) {
  return (
    <Message tone={tone} title={title}>
      {help}
    </Message>
  )
}
