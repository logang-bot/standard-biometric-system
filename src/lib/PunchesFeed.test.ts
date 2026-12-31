import { beforeEach, expect, it, vi } from 'vitest'
import { punch } from '@/test/data'
import type { Api } from './api'
import { PunchesFeed, RETRY_MS } from './PunchesFeed'
import type { DayOfPunches } from './punches'

type Answer = DayOfPunches | Error

let asked: string[]
let answers: Record<string, Answer>
let feed: PunchesFeed

const TODAY = '/api/punches'
const monday = (...punches: DayOfPunches['punches']) => ({ day: '2026-12-28', punches })
const saturday = (...punches: DayOfPunches['punches']) => ({ day: '2026-12-26', punches })
const NONE_LEFT = { day: null, punches: [] }
const settled = () => vi.advanceTimersByTimeAsync(0)
const ids = () => feed.current.days.map(({ day, punches }) => [day, punches.map(({ id }) => id)])

beforeEach(() => {
  vi.useFakeTimers()
  asked = []
  answers = {}
  const get = async (path: string) => {
    asked.push(path)
    const answer = answers[path]
    if (!answer || answer instanceof Error) throw answer ?? new Error(`no answer for ${path}`)
    return answer
  }
  feed = new PunchesFeed({ get } as unknown as Api)
})

async function openWith(today: DayOfPunches) {
  answers[TODAY] = today
  feed.reload()
  await settled()
}

async function openWithSaturday() {
  await openWith(monday(punch(5, '08:33')))
  answers['/api/punches?before=2026-12-28'] = saturday(punch(2, '2026-12-26T08:30:00'))
  feed.bringEarlier()
  await settled()
}

it('the first answer marks nothing as new, and later ones only what was not there', async () => {
  await openWith(monday(punch(1, '08:33')))
  expect(feed.current).toMatchObject({ hasLoaded: true, hasFailed: false })
  expect([...feed.current.days[0]!.newIds]).toEqual([])
  answers['/api/punches?day=2026-12-28'] = monday(punch(3, '08:40'), punch(1, '08:33'))
  feed.added(['2026-12-28'])
  await settled()
  expect(ids()).toEqual([['2026-12-28', [3, 1]]])
  expect([...feed.current.days[0]!.newIds]).toEqual([3])
})

it('the first punch of an empty day is new', async () => {
  await openWith(monday())
  answers['/api/punches?day=2026-12-28'] = monday(punch(1, '08:33'))
  feed.added(['2026-12-28'])
  await settled()
  expect([...feed.current.days[0]!.newIds]).toEqual([1])
})

it('asks again only for the days of the event that are on screen', async () => {
  await openWithSaturday()
  asked = []
  answers['/api/punches?day=2026-12-26'] = saturday(punch(6, '2026-12-26T12:30:00'), punch(2, '2026-12-26T08:30:00'))
  feed.added(['2026-12-01', '2026-12-26'])
  await settled()
  expect(asked).toEqual(['/api/punches?day=2026-12-26'])
  expect(ids()).toEqual([
    ['2026-12-28', [5]],
    ['2026-12-26', [6, 2]],
  ])
})

it('a late punch of a day that was skipped puts that day in its place', async () => {
  await openWithSaturday()
  answers['/api/punches?day=2026-12-27'] = { day: '2026-12-27', punches: [punch(7, '2026-12-27T09:00:00')] }
  feed.added(['2026-12-27'])
  await settled()
  expect(ids().map(([day]) => day)).toEqual(['2026-12-28', '2026-12-27', '2026-12-26'])
})

it('ignores a day that is still to come', async () => {
  await openWith(monday())
  asked = []
  feed.added(['2027-01-15'])
  await settled()
  expect(asked).toEqual([])
})

it('many events while one request is running need only one more', async () => {
  await openWith(monday())
  asked = []
  answers['/api/punches?day=2026-12-28'] = monday(punch(1, '08:33'))
  for (let event = 0; event < 50; event += 1) feed.added(['2026-12-28'])
  await settled()
  expect(asked).toHaveLength(2)
})

it('brings one day at a time until there are none left', async () => {
  await openWithSaturday()
  expect(ids().map(([day]) => day)).toEqual(['2026-12-28', '2026-12-26'])
  answers['/api/punches?before=2026-12-26'] = NONE_LEFT
  feed.bringEarlier()
  expect(feed.current.isBringingEarlier).toBe(true)
  await settled()
  expect(feed.current).toMatchObject({ isBringingEarlier: false, hasNoEarlier: true })
  feed.added(['2026-12-01'])
  await settled()
  expect(feed.current.hasNoEarlier).toBe(false)
})

it('when the day changes, today is the new one and the punches stay under the previous one', async () => {
  await openWith(monday(punch(1, '23:58')))
  answers[TODAY] = { day: '2026-12-29', punches: [] }
  feed.dayChanged()
  await settled()
  expect(ids()).toEqual([
    ['2026-12-29', []],
    ['2026-12-28', [1]],
  ])
})

it('when the day changes, a day without punches is not kept', async () => {
  await openWith(monday())
  answers[TODAY] = { day: '2026-12-29', punches: [] }
  feed.dayChanged()
  await settled()
  expect(ids()).toEqual([['2026-12-29', []]])
})

it('a failure keeps what was loaded, and is tried again by itself', async () => {
  answers[TODAY] = new Error('stopped')
  feed.reload()
  await settled()
  expect(feed.current).toMatchObject({ hasLoaded: false, hasFailed: true })
  answers[TODAY] = monday(punch(1, '08:33'))
  await vi.advanceTimersByTimeAsync(RETRY_MS)
  expect(feed.current).toMatchObject({ hasLoaded: true, hasFailed: false })

  answers['/api/punches?day=2026-12-28'] = new Error('stopped')
  feed.added(['2026-12-28'])
  await settled()
  expect(feed.current).toMatchObject({ hasLoaded: true, hasFailed: true })
  expect(ids()).toEqual([['2026-12-28', [1]]])
  answers['/api/punches?day=2026-12-28'] = monday(punch(2, '08:40'), punch(1, '08:33'))
  await vi.advanceTimersByTimeAsync(RETRY_MS)
  expect(ids()).toEqual([['2026-12-28', [2, 1]]])
})

it('asks for nothing more after it is stopped', async () => {
  answers[TODAY] = new Error('stopped')
  feed.reload()
  await settled()
  feed.stop()
  asked = []
  await vi.advanceTimersByTimeAsync(RETRY_MS * 3)
  expect(asked).toEqual([])
})
