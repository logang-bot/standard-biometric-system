import type { Role } from './users'

export type SectionName = 'punches' | 'terminals' | 'users' | 'history' | 'settings' | 'system'

const FOR_ADMINS: readonly SectionName[] = ['users', 'history', 'settings']

export const FIRST_SECTION: SectionName = 'punches'

export function canOpen(role: Role, section: SectionName): boolean {
  return role === 'admin' || !FOR_ADMINS.includes(section)
}
