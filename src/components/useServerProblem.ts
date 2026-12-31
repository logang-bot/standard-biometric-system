import { DATABASE_TONES, shownDatabaseState, type ShownDatabaseState } from '@/lib/systemStatus'
import { es } from '@/strings/es'
import { useConnection } from './useConnection'
import { useServerHealth } from './useServerHealth'

export interface ServerProblem {
  tone: 'waiting' | 'failed'
  title: string
  help: string
}

/** What is wrong with the server or the database, with the same words as
 *  Estado del sistema. Nothing while the page is still connecting. */
export function useServerProblem(): ServerProblem | undefined {
  const { status } = useConnection()
  const { health } = useServerHealth()
  if (status !== 'closed') return health && databaseProblem(shownDatabaseState(status, health))
  const { text, help } = es.serverStates.closed
  return { tone: 'waiting', title: es.status.of(es.status.server, text), help }
}

function databaseProblem(state: ShownDatabaseState): ServerProblem | undefined {
  if (state === 'connected' || state === 'unknown') return undefined
  const { text, help } = es.databaseStates[state]
  const tone = DATABASE_TONES[state] === 'failed' ? 'failed' : 'waiting'
  return { tone, title: es.status.of(es.status.database, text), help }
}
