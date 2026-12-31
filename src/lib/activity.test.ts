import { expect, it } from 'vitest'
import codes from '../../shared/server-codes.json'
import { entry } from '@/test/data'
import { inWords } from './activity'

const NOW = new Date('2026-12-28T18:36:00Z')
const words = (changes: Parameters<typeof entry>[1]) => inWords(entry(1, changes), NOW)

it('each action has its own sentence', () => {
  const sentences = codes.actions.map((action) => words({ action, subject: 'Luis' }).sentence)
  expect(new Set(sentences).size).toBe(codes.actions.length)
})

it('an action that this version does not know has a general one', () => {
  expect(words({ action: 'employee_created' }).sentence).toBe('Hizo un cambio que esta versión no conoce')
})

it('shows a value only when there was one before too', () => {
  expect(words({ before: null, after: { name: 'Luis', role: 'hr' } }).values).toEqual([])
  expect(words({ before: { name: null, status: 'pending' }, after: { name: 'A', status: 'approved' } }).values).toEqual([
    'Estado: Pendiente → Aprobado',
  ])
  expect(words({ before: { active: true }, after: { active: false } }).values).toEqual(['Estado: Activo → Desactivado'])
})

it('ignores fields that it does not know, and values without a text', () => {
  expect(words({ before: { shift: 'a', role: 'x' }, after: { shift: 'b', role: 'hr' } }).values).toEqual([])
})
