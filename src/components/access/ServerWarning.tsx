import { useEffect } from 'react'
import { useConnection } from '@/components/useConnection'
import { useServerProblem } from '@/components/useServerProblem'
import { askForSetup } from '@/lib/useSessionChannel'
import { es } from '@/strings/es'
import { AccessCard } from './AccessCard'
import { ServerProblemMessage } from './ServerProblemMessage'

const ASK_AGAIN_MS = 5000

/** Until the server says whether the setup is needed, nobody knows which
 *  screen comes next. */
export function ServerWarning() {
  const problem = useServerProblem()
  useKeepAsking(!problem)
  return (
    <AccessCard>
      {problem ? (
        <ServerProblemMessage problem={problem} />
      ) : (
        <p role="status" className="text-muted-foreground">
          {es.serverStates.connecting.text}
        </p>
      )}
    </AccessCard>
  )
}

/** The first time is asked when the server says hello. If only that failed,
 *  nothing else would ask again. */
function useKeepAsking(canAnswer: boolean) {
  const { api, session, status } = useConnection()
  const isAsking = canAnswer && status === 'open'
  useEffect(() => {
    if (!isAsking) return
    const timer = setInterval(() => askForSetup({ api, session }), ASK_AGAIN_MS)
    return () => clearInterval(timer)
  }, [isAsking, api, session])
}
