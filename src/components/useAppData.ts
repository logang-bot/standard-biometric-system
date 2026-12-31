import { createContext, useContext } from 'react'
import type { Health } from '@/lib/systemStatus'
import type { LoadedTerminals } from '@/lib/useTerminals'

export interface SharedData extends LoadedTerminals {
  health: Health | undefined
  /** Whether what is on screen follows what happens in the server. */
  isUpToDate: boolean
}

export const AppDataContext = createContext<SharedData | null>(null)

export function useAppData(): SharedData {
  const data = useContext(AppDataContext)
  if (!data) throw new Error('useAppData needs an AppData above it')
  return data
}
