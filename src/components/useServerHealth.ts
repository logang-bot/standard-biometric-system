import { createContext, useContext } from 'react'
import type { Health } from '@/lib/systemStatus'

export interface KnownHealth {
  health: Health | undefined
  /** Whether what is on screen follows what happens in the server. */
  isUpToDate: boolean
}

export const ServerHealthContext = createContext<KnownHealth | null>(null)

export function useServerHealth(): KnownHealth {
  const known = useContext(ServerHealthContext)
  if (!known) throw new Error('useServerHealth needs a ServerHealth above it')
  return known
}
