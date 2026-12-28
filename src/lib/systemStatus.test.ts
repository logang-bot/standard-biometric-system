import { expect, it } from 'vitest'
import type { ConnectionStatus } from './events'
import { shownDatabaseState, type DatabaseState } from './systemStatus'

const DATABASE_STATES: DatabaseState[] = ['connecting', 'connected', 'unavailable', 'too_new', 'migration_failed']
const healthWith = (state: DatabaseState) => ({ version: '1', database: { state } })

it.each(DATABASE_STATES)('shows %s while the server is connected', (state) => {
  expect(shownDatabaseState('open', healthWith(state))).toBe(state)
})

it.each(['connecting', 'closed'] satisfies ConnectionStatus[])('does not know the database while %s', (status) => {
  for (const state of DATABASE_STATES) expect(shownDatabaseState(status, healthWith(state))).toBe('unknown')
  expect(shownDatabaseState(status, undefined)).toBe('unknown')
})

it('waits for the first answer of the server', () => {
  expect(shownDatabaseState('open', undefined)).toBe('connecting')
})
