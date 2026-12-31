import assert from 'node:assert/strict'
import test from 'node:test'
import { readOptions } from './options.mjs'

test('without options it is one terminal that punches every 20 seconds', () => {
  assert.deepEqual(readOptions([]), { serial: 'SIM0001', every: 20, days: 0, repeat: false })
})

test('each option can be changed', () => {
  const args = ['--serial', 'SIM0002', '--every', '2.5', '--days', '3', '--repeat']
  assert.deepEqual(readOptions(args), { serial: 'SIM0002', every: 2.5, days: 3, repeat: true })
})

test('a wrong option is explained', () => {
  assert.throws(() => readOptions(['--every', 'often']), /--every/)
  assert.throws(() => readOptions(['--every', '0']), /--every/)
  assert.throws(() => readOptions(['--days', '-1']), /--days/)
  assert.throws(() => readOptions(['--days', '1.5']), /--days/)
  assert.throws(() => readOptions(['--serial', 'SIM 1']), /--serial/)
  assert.throws(() => readOptions(['--speed', '2']), /--speed/)
})
