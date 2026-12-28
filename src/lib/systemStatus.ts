import type { ConnectionStatus } from './events'

export type DatabaseState = 'connecting' | 'connected' | 'unavailable' | 'too_new' | 'migration_failed'

export interface DatabaseStatus {
  state: DatabaseState
  schemaVersion?: number
}

/** The answer of `/api/health`, and the data of every `hello`. */
export interface Health {
  version: string
  database: DatabaseStatus
}

export type ShownDatabaseState = DatabaseState | 'unknown'

/** `waiting` solves itself, and `failed` needs someone to act. */
export type Tone = 'working' | 'waiting' | 'failed' | 'unknown'

export const SERVER_TONES: Record<ConnectionStatus, Tone> = {
  connecting: 'waiting',
  open: 'working',
  closed: 'waiting',
}

export const DATABASE_TONES: Record<ShownDatabaseState, Tone> = {
  unknown: 'unknown',
  connecting: 'waiting',
  connected: 'working',
  unavailable: 'waiting',
  too_new: 'failed',
  migration_failed: 'failed',
}

/** Without a connection, the last thing the server said may no longer be true. */
export function shownDatabaseState(connection: ConnectionStatus, health: Health | undefined): ShownDatabaseState {
  if (connection !== 'open') return 'unknown'
  return health?.database.state ?? 'connecting'
}
