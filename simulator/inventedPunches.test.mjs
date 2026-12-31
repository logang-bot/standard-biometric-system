import assert from 'node:assert/strict'
import test from 'node:test'
import { punchAt, punchesOfDaysBefore } from './inventedPunches.mjs'

const LINE = /^\d+\t\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\t[0-5]\t(0|1|4|15)$/

test('a punch has the time of Bolivia, whatever the time zone of the PC', () => {
  const line = punchAt(new Date('2026-12-29T02:30:05Z'))
  assert.match(line, LINE)
  assert.equal(line.split('\t')[1], '2026-12-28 22:30:05')
})

test('the days before are whole, in order, and leave today out', () => {
  const lines = punchesOfDaysBefore(3, new Date('2027-01-02T12:00:00Z'))
  for (const line of lines) assert.match(line, LINE)
  const times = lines.map((line) => line.split('\t')[1])
  assert.deepEqual(times, times.toSorted())
  const days = new Set(times.map((time) => time.slice(0, 10)))
  assert.deepEqual([...days], ['2026-12-30', '2026-12-31', '2027-01-01'])
  assert.equal(new Set(lines).size, lines.length)
  assert.deepEqual(punchesOfDaysBefore(0, new Date()), [])
})
