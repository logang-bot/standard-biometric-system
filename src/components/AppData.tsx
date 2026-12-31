import type { ReactNode } from 'react'
import { useHealth } from '@/lib/useHealth'
import { useTerminals } from '@/lib/useTerminals'
import { AppDataContext } from './useAppData'
import { useConnection } from './useConnection'

/** Keeps what every section needs, so that it is right whenever one opens. */
export function AppData({ children }: { children: ReactNode }) {
  const { status } = useConnection()
  const health = useHealth()
  const terminals = useTerminals()
  const isUpToDate = status === 'open' && health?.database.state === 'connected'

  return <AppDataContext.Provider value={{ ...terminals, health, isUpToDate }}>{children}</AppDataContext.Provider>
}
