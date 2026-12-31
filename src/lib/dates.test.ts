/// <reference types="node" />
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { capitalized, dateInWords, dayInBolivia, momentInWords, timeOf, timeSince, whenInWords } from './dates'

const at = (instant: string) => new Date(instant)
const MONDAY_AFTERNOON = at('2026-12-28T18:36:00Z')

describe.each([
  ['UTC', 0],
  ['America/La_Paz', 240],
  ['Asia/Tokyo', -540],
])('with the PC in %s', (zone, offset) => {
  const before = process.env.TZ
  beforeEach(() => {
    process.env.TZ = zone
    expect(new Date().getTimezoneOffset()).toBe(offset)
  })
  afterEach(() => {
    if (before === undefined) delete process.env.TZ
    else process.env.TZ = before
  })

  it('a time has 24 hours and two digits, as the terminal sent it', () => {
    expect(timeOf('2026-12-28T08:05:42')).toBe('08:05')
    expect(timeOf('2026-12-28T21:30:00')).toBe('21:30')
  })

  it('a date has the year only when it is not the current one', () => {
    expect(dateInWords('2026-12-28', MONDAY_AFTERNOON)).toBe('lunes 28 de diciembre')
    expect(dateInWords('2026-12-28', at('2027-01-04T12:00:00Z'))).toBe('lunes 28 de diciembre de 2026')
    expect(dateInWords('2026-12-28', at('2027-01-01T02:00:00Z'))).toBe('lunes 28 de diciembre')
  })

  it('the day is the one in Bolivia', () => {
    expect(dayInBolivia(at('2026-12-29T03:59:59Z'))).toBe('2026-12-28')
    expect(dayInBolivia(at('2026-12-29T04:00:00Z'))).toBe('2026-12-29')
  })

  it('a moment has its date only when it was not today', () => {
    expect(momentInWords(at('2026-12-28T18:05:00Z'), MONDAY_AFTERNOON)).toBe('las 14:05')
    const sunday = momentInWords(at('2026-12-27T22:40:00Z'), MONDAY_AFTERNOON)
    expect(sunday).toBe('el domingo 27 de diciembre a las 18:40')
    expect(whenInWords(at('2026-12-28T18:05:00Z'), MONDAY_AFTERNOON)).toBe('a las 14:05')
    expect(whenInWords(at('2026-12-27T22:40:00Z'), MONDAY_AFTERNOON)).toBe(sunday)
  })
})

it.each([
  [0, 'hace 0 s'],
  [12, 'hace 12 s'],
  [59.9, 'hace 59 s'],
  [72, 'hace 1 min'],
  [4 * 60, 'hace 4 min'],
  [59 * 60 + 59, 'hace 59 min'],
  [2 * 3600, 'hace 2 h'],
  [24 * 3600, 'hace 1 día'],
  [72 * 3600, 'hace 3 días'],
  [-5, 'hace 0 s'],
])('%s seconds are written %s', (seconds, words) => {
  expect(timeSince(new Date(MONDAY_AFTERNOON.getTime() - seconds * 1000), MONDAY_AFTERNOON)).toBe(words)
})

it('a date can start a title', () => {
  expect(capitalized('sábado 26 de diciembre')).toBe('Sábado 26 de diciembre')
})
