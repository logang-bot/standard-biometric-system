import { Activity, Clock, FingerprintPattern, History, Settings, Users, type LucideIcon } from 'lucide-react'
import type { SectionName } from '@/lib/sections'

/** In the order of the menu. The last one stays at the bottom, apart from the
 *  daily work. */
export const SECTIONS: readonly { name: SectionName; icon: LucideIcon }[] = [
  { name: 'punches', icon: Clock },
  { name: 'terminals', icon: FingerprintPattern },
  { name: 'users', icon: Users },
  { name: 'history', icon: History },
  { name: 'settings', icon: Settings },
  { name: 'system', icon: Activity },
]
