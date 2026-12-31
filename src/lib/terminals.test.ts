import { expect, it } from 'vitest'
import { pendingTerminal, terminal } from '@/test/data'
import { inOrder, withChanged } from './terminals'

const names = (terminals: ReturnType<typeof inOrder>) => terminals.map(({ name, serialNumber }) => name ?? serialNumber)

const back = terminal({ id: 3, name: 'puerta trasera' })
const front = terminal({ id: 4, name: 'Entrada principal' })
const blocked = terminal({ id: 5, name: 'Almacén', status: 'blocked' })
const older = pendingTerminal({ id: 6, serialNumber: 'OLDER' })
const newer = pendingTerminal({ id: 7, serialNumber: 'NEWER' })

it('puts the newest pending ones first, then the approved by name, and the blocked last', () => {
  expect(names(inOrder([blocked, back, older, front, newer]))).toEqual([
    'NEWER',
    'OLDER',
    'Entrada principal',
    'puerta trasera',
    'Almacén',
  ])
})

it('replaces the terminal that changed and moves it to its place', () => {
  const approved = { ...older, name: 'Oficina', status: 'approved' as const }
  expect(names(withChanged([newer, older, front, back], approved))).toEqual([
    'NEWER',
    'Entrada principal',
    'Oficina',
    'puerta trasera',
  ])
})

it('adds a terminal that was not there', () => {
  expect(names(withChanged([front], newer))).toEqual(['NEWER', 'Entrada principal'])
})
