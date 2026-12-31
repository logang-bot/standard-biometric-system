import { useCallback } from 'react'
import type { Api } from '@/lib/api'
import type { SessionFeed, SessionOnScreen } from '@/lib/SessionFeed'
import { useFeed } from '@/lib/useFeed'
import type { User } from '@/lib/users'
import { useConnection } from './useConnection'

/** What is on screen about the session, and how to change it. */
export function useSession(): SessionOnScreen & { feed: SessionFeed; logOut: () => void } {
  const { api, session } = useConnection()
  const logOut = useCallback(() => {
    endInServer(api)
    session.ended()
  }, [api, session])
  return { ...useFeed(session), feed: session, logOut }
}

/** The page forgets the key even if the server doesn't answer. */
export function endInServer(api: Api): void {
  api.delete('/api/session').catch(() => {})
}

/** Whoever is logged in, for what only exists during a session. */
export function useUser(): User {
  const { session } = useConnection()
  const { user } = useFeed(session)
  if (!user) throw new Error('useUser needs an open session')
  return user
}
