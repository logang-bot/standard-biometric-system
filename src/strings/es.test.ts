import { describe, expect, it } from 'vitest'
import codes from '../../shared/server-codes.json'
import { es } from './es'

type State = { text: string; help?: string }
const databaseStates: Record<string, State | undefined> = es.databaseStates
const serverStates: Record<string, State> = es.serverStates
const errors: Record<string, string | undefined> = es.errors

describe('every code of the server has its text', () => {
  it.each(codes.errors)('error %s', (code) => expect(errors[code]).toBeTruthy())
  it.each(codes.databaseStates)('database %s', (state) => expect(databaseStates[state]?.text).toBeTruthy())
})

it('every state that is not working says what to do', () => {
  const states = { ...databaseStates, ...serverStates }
  const withoutHelp = Object.keys(states).filter((name) => !states[name]?.help)
  expect(withoutHelp).toEqual(['connected', 'open'])
})
