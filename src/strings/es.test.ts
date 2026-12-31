import { describe, expect, it } from 'vitest'
import codes from '../../shared/server-codes.json'
import { es } from './es'

type State = { text: string; help?: string }
const databaseStates: Record<string, State | undefined> = es.databaseStates
const serverStates: Record<string, State> = es.serverStates
const errors: Record<string, string | undefined> = es.errors
const kinds: Record<string, string | undefined> = es.punches.kinds
const methods: Record<string, string | undefined> = es.punches.methods
const terminalStatuses: Record<string, string | undefined> = es.terminals.statuses
const roles: Record<string, string | undefined> = es.access.roles
const roleHelp: Record<string, string | undefined> = es.users.roleHelp

describe('every code of the server has its text', () => {
  it.each(codes.errors)('error %s', (code) => expect(errors[code]).toBeTruthy())
  it.each(codes.punchKinds)('kind %s', (kind) => expect(kinds[kind]).toBeTruthy())
  it.each(codes.punchMethods)('method %s', (method) => expect(methods[method]).toBeTruthy())
  it.each(codes.terminalStatuses)('terminal %s', (status) => expect(terminalStatuses[status]).toBeTruthy())
  it.each(codes.roles)('role %s', (role) => expect(roles[role] && roleHelp[role]).toBeTruthy())
  it.each(codes.actions)('action %s', (action) => expect(es.history.actions[action]?.('Ana')).toBeTruthy())
  it.each(codes.databaseStates)('database %s', (state) => expect(databaseStates[state]?.text).toBeTruthy())
})

it('every state that is not working says what to do', () => {
  const states = { ...databaseStates, ...serverStates }
  const withoutHelp = Object.keys(states).filter((name) => !states[name]?.help)
  expect(withoutHelp).toEqual(['connected', 'open'])
})
