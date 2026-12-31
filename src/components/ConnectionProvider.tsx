import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createApi } from '@/lib/api'
import { eventsUrl } from '@/lib/backend'
import { EventClient } from '@/lib/events'
import { SessionFeed } from '@/lib/SessionFeed'
import { ConnectionContext } from './useConnection'

/** Keeps the only connection to the server, with the session that it uses, and
 *  shares it with the screens. */
export function ConnectionProvider({ baseUrl, children }: { baseUrl: string; children: ReactNode }) {
  const [connection] = useState(() => connectTo(baseUrl))
  const { client } = connection
  const [subscribe] = useState(() => (changed: () => void) => client.onStatus(changed))
  const status = useSyncExternalStore(subscribe, () => client.status)

  useEffect(() => client.start(), [client])

  return <ConnectionContext.Provider value={{ ...connection, status }}>{children}</ConnectionContext.Provider>
}

function connectTo(baseUrl: string) {
  const session = new SessionFeed()
  return { session, api: createApi(baseUrl, session), client: new EventClient(eventsUrl(baseUrl)) }
}
