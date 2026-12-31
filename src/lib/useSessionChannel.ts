import { useEffect } from 'react'
import { useConnection, type Connection } from '@/components/useConnection'
import type { DatabaseStatus } from './systemStatus'
import type { User } from './users'

type Reaction = (connection: Connection, data: unknown) => void

const REACTIONS: Record<string, Reaction | undefined> = {
  hello: (connection) => (connection.session.key ? sendKey(connection) : askForSetup(connection)),
  'database.changed': (connection, data) => {
    if ((data as DatabaseStatus).state === 'connected') askForSetup(connection)
  },
  'session.started': ({ session }, user) => session.changed(user as User),
  'session.changed': ({ session }, user) => session.changed(user as User),
  'session.ended': ({ session }) => session.ended('ended'),
}

/** Keeps the session of the page and the one of the live channel together. It
 *  sends the key once everything that loads data is already listening. */
export function useSessionChannel(): void {
  const connection = useConnection()
  const { client, session, api } = connection
  const { key } = session
  useEffect(
    () => client.onEvent(({ type, data }) => REACTIONS[type]?.({ client, session, api, status: client.status }, data)),
    [client, session, api],
  )
  useEffect(() => {
    if (key) client.send({ type: 'session', key })
  }, [client, key])
}

function sendKey({ client, session }: Connection): void {
  client.send({ type: 'session', key: session.key })
}

/** Without a database it can't be known, and it is asked again when the
 *  database returns. */
export function askForSetup({ api, session }: Pick<Connection, 'api' | 'session'>): void {
  if (session.key) return
  const learn = ({ needed }: { needed: boolean }) => session.key || session.learnSetup(needed)
  api.get<{ needed: boolean }>('/api/setup').then(learn, () => {})
}
