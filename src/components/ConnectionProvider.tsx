import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createApi } from '@/lib/api'
import { eventsUrl } from '@/lib/backend'
import { EventClient } from '@/lib/events'
import { ConnectionContext } from './useConnection'

/** Keeps the only connection to the server, and shares it with the screens. */
export function ConnectionProvider({ baseUrl, children }: { baseUrl: string; children: ReactNode }) {
  const [{ api, client }] = useState(() => ({
    api: createApi(baseUrl),
    client: new EventClient(eventsUrl(baseUrl)),
  }))
  const [subscribe] = useState(() => (changed: () => void) => client.onStatus(changed))
  const status = useSyncExternalStore(subscribe, () => client.status)

  useEffect(() => client.start(), [client])

  return <ConnectionContext.Provider value={{ api, client, status }}>{children}</ConnectionContext.Provider>
}
