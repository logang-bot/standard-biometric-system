import { createContext, useContext } from 'react'
import type { Api } from '@/lib/api'
import type { ConnectionStatus, EventClient } from '@/lib/events'
import type { SessionFeed } from '@/lib/SessionFeed'

export interface Connection {
  api: Api
  client: EventClient
  session: SessionFeed
  status: ConnectionStatus
}

export const ConnectionContext = createContext<Connection | null>(null)

export function useConnection(): Connection {
  const connection = useContext(ConnectionContext)
  if (!connection) throw new Error('useConnection needs a ConnectionProvider above it')
  return connection
}
