import type { Punch } from '@/lib/punches'
import type { Terminal } from '@/lib/terminals'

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
