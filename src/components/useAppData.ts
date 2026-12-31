import { createContext, useContext } from 'react'
import type { LoadedTerminals } from '@/lib/useTerminals'

export const AppDataContext = createContext<LoadedTerminals | null>(null)

export function useAppData(): LoadedTerminals {
  const data = useContext(AppDataContext)
  if (!data) throw new Error('useAppData needs an AppData above it')
  return data
}
