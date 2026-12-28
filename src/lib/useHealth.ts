import { useEffect, useState } from 'react'
import { useConnection } from '@/components/useConnection'
import type { Api } from './api'
import type { EventClient, ServerEvent } from './events'
import type { DatabaseStatus, Health } from './systemStatus'

/** What the server last said about itself and the database. */
export function useHealth(): Health | undefined {
  const { api, client } = useConnection()
  const [health, setHealth] = useState<Health>()
  useEffect(() => followHealth(client, api, setHealth), [api, client])
  return health
}

type Update = (change: (before: Health | undefined) => Health | undefined) => void

/** An answer that was asked for before a newer event is not used. */
export function followHealth(client: EventClient, api: Api, update: Update): () => void {
  let newest = 0
  const stopEvents = client.onEvent((event) => {
    newest += 1
    update((before) => afterEvent(before, event))
  })
  const stopReloads = client.onReloadNeeded(() => {
    const asked = (newest += 1)
    loadHealth(api, (health) => asked === newest && update(() => health))
  })
  return () => [stopEvents, stopReloads].forEach((stop) => stop())
}

function loadHealth(api: Api, use: (health: Health) => void): void {
  api.get<Health>('/api/health').then(use, ignoreUntilTheNextEvent)
}

const ignoreUntilTheNextEvent = () => {}

function afterEvent(before: Health | undefined, { type, data }: ServerEvent): Health | undefined {
  if (type === 'hello') return data as Health
  if (type === 'database.changed' && before) return { ...before, database: data as DatabaseStatus }
  return before
}
