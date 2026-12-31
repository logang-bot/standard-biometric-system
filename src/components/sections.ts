import { Activity, Clock, FingerprintPattern, type LucideIcon } from 'lucide-react'

export type SectionName = 'punches' | 'terminals' | 'system'

/** In the order of the menu. The last one stays at the bottom, apart from the
 *  daily work. */
export const SECTIONS: readonly { name: SectionName; icon: LucideIcon }[] = [
  { name: 'punches', icon: Clock },
  { name: 'terminals', icon: FingerprintPattern },
  { name: 'system', icon: Activity },
]
