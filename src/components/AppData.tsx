import type { ReactNode } from 'react'
import { useTerminals } from '@/lib/useTerminals'
import { AppDataContext } from './useAppData'

/** Keeps what every section needs, so that it is right whenever one opens. It
 *  exists only during a session, so nothing of one is left for the next. */
export function AppData({ children }: { children: ReactNode }) {
  return <AppDataContext.Provider value={useTerminals()}>{children}</AppDataContext.Provider>
}
