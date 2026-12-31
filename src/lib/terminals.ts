export type TerminalStatus = 'pending' | 'approved' | 'blocked'

/** A terminal as the API and the events give it. */
export interface Terminal {
  id: number
  serialNumber: string
  name: string | null
  status: TerminalStatus
  connected: boolean
  firstContactAt: string
  lastContactAt: string
}

const ORDER: Record<TerminalStatus, number> = { pending: 0, approved: 1, blocked: 2 }

const byName = new Intl.Collator('es')

/** The newest pending ones first, then the others by name. */
export function inOrder(terminals: readonly Terminal[]): Terminal[] {
  return [...terminals].sort(
    (one, other) =>
      ORDER[one.status] - ORDER[other.status] ||
      byName.compare(one.name ?? '', other.name ?? '') ||
      other.id - one.id,
  )
}

/** The list after a terminal changed, or appeared. */
export function withChanged(terminals: readonly Terminal[], changed: Terminal): Terminal[] {
  return inOrder([...terminals.filter(({ id }) => id !== changed.id), changed])
}

export function countPending(terminals: readonly Terminal[] = []): number {
  return terminals.filter(({ status }) => status === 'pending').length
}

/** What a person calls it. */
export function calledAs({ name, serialNumber }: Terminal): string {
  return name ?? serialNumber
}
