import type { ActivityEntry } from '@/lib/activity'
import type { Punch } from '@/lib/punches'
import type { Terminal } from '@/lib/terminals'
import type { User } from '@/lib/users'

/** Monday, 28 December 2026, at 14:36 in Bolivia. */
export const NOW = '2026-12-28T18:36:00Z'

export function terminal(changes: Partial<Terminal> = {}): Terminal {
  return {
    id: 1,
    serialNumber: 'CQZ7224560183',
    name: 'Entrada principal',
    status: 'approved',
    connected: true,
    firstContactAt: '2026-12-01T12:00:00Z',
    lastContactAt: '2026-12-28T18:35:48Z',
    ...changes,
  }
}

export const pendingTerminal = (changes: Partial<Terminal> = {}) =>
  terminal({ id: 2, serialNumber: 'CQZ7224560417', name: null, status: 'pending', connected: false, ...changes })

/** An entry with the fingerprint, on 28 December unless it says another day. */
export function punch(id: number, time: string, changes: Partial<Punch> = {}): Punch {
  const localTime = time.includes('T') ? time : `2026-12-28T${time}:10`
  const usual = { employeeNumber: '17', kind: 'entry', method: 'fingerprint', terminalName: 'Entrada principal' } as const
  return { id, localTime, ...usual, ...changes }
}

/** Ana, the admin of the tests. */
export function user(changes: Partial<User> = {}): User {
  return {
    id: 1,
    username: 'ana.rojas',
    name: 'Ana Rojas',
    role: 'admin',
    active: true,
    passwordIsTemporary: false,
    ...changes,
  }
}

export const luis = (changes: Partial<User> = {}) =>
  user({ id: 2, username: 'luis.vargas', name: 'Luis Vargas', role: 'hr', ...changes })

/** Ana blocked a terminal at 09:02 of 28 December. */
const BLOCKED: Omit<ActivityEntry, 'id'> = {
  happenedAt: '2026-12-28T13:02:00Z',
  userName: 'Ana Rojas',
  username: 'ana.rojas',
  action: 'terminal_blocked',
  subject: 'Almacén',
  before: { status: 'approved' },
  after: { status: 'blocked' },
}

export const entry = (id: number, changes: Partial<ActivityEntry> = {}): ActivityEntry => ({
  id,
  ...BLOCKED,
  ...changes,
})
