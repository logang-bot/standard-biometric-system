import { Message } from '@/components/Message'
import { useServerProblem } from '@/components/useServerProblem'
import { es } from '@/strings/es'
import { AccessCard } from './AccessCard'

/** Until the server says whether the setup is needed, nobody knows which
 *  screen comes next. */
export function ServerWarning() {
  const problem = useServerProblem()
  return (
    <AccessCard>
      {problem ? (
        <Message tone={problem.tone} title={problem.title}>
          {problem.help}
        </Message>
      ) : (
        <p role="status" className="text-muted-foreground">
          {es.serverStates.connecting.text}
        </p>
      )}
    </AccessCard>
  )
}
