import type { ReactNode } from 'react'
import { useHealth } from '@/lib/useHealth'
import { useConnection } from './useConnection'
import { ServerHealthContext } from './useServerHealth'

/** How the server and the database are. It is needed before the login too. */
export function ServerHealth({ children }: { children: ReactNode }) {
  const { status } = useConnection()
  const health = useHealth()
  const isUpToDate = status === 'open' && health?.database.state === 'connected'
  return <ServerHealthContext.Provider value={{ health, isUpToDate }}>{children}</ServerHealthContext.Provider>
}
