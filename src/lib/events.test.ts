import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeSocket } from '@/test/FakeSocket'
import { EventClient, LONGEST_WAIT_MS, WAITS_MS, waitBefore } from './events'

const WITHOUT_VARIATION = () => 0.5

function startedClient() {
  const client = new EventClient('ws://127.0.0.1:8080/api/events', WITHOUT_VARIATION)
  const seen = { statuses: [] as string[], events: [] as string[], reloads: 0 }
  client.onStatus((status) => seen.statuses.push(status))
  client.onEvent(({ type }) => seen.events.push(type))
  client.onReloadNeeded(() => (seen.reloads += 1))
  return { client, seen, stop: client.start() }
}

function waitForNextAttempt(): number {
  const before = FakeSocket.all.length
  let waited = 0
  for (; FakeSocket.all.length === before; waited += 100) vi.advanceTimersByTime(100)
  return waited
}

beforeEach(() => {
  FakeSocket.install()
  vi.useFakeTimers()
})

describe('waitBefore', () => {
  it('grows up to 10 seconds', () => {
    const waits = Array.from({ length: 8 }, (_, attempt) => waitBefore(attempt, WITHOUT_VARIATION))
    expect(waits).toEqual([...WAITS_MS, LONGEST_WAIT_MS, LONGEST_WAIT_MS])
  })

  it('varies by 20 % and never passes 10 seconds', () => {
    expect(waitBefore(0, () => 0)).toBe(400)
    expect(waitBefore(0, () => 1)).toBe(600)
    expect(waitBefore(9, () => 1)).toBe(LONGEST_WAIT_MS)
  })
})

describe('EventClient', () => {
  it('delivers the events and says that it is open', () => {
    const { client, seen } = startedClient()
    expect(client.status).toBe('connecting')
    FakeSocket.latest.open()
    FakeSocket.latest.receive('hello')
    FakeSocket.latest.receive('database.changed')
    expect(seen).toEqual({ statuses: ['open'], events: ['hello', 'database.changed'], reloads: 0 })
  })

  it('connects again by itself, and then asks to load the data again', () => {
    const { seen } = startedClient()
    FakeSocket.latest.open()
    FakeSocket.latest.drop()
    waitForNextAttempt()
    FakeSocket.latest.open()
    expect(seen.statuses).toEqual(['open', 'closed', 'open'])
    expect(seen.reloads).toBe(1)
  })

  it('waits longer after each failure, and starts over once it connects', () => {
    startedClient()
    const waits = Array.from({ length: 7 }, () => {
      FakeSocket.latest.drop()
      return waitForNextAttempt()
    })
    expect(waits).toEqual([500, 1000, 2000, 4000, 8000, 10_000, 10_000])
    FakeSocket.latest.open()
    FakeSocket.latest.drop()
    expect(waitForNextAttempt()).toBe(500)
  })

  it('asks to load the data again after a resync', () => {
    const { seen } = startedClient()
    FakeSocket.latest.open()
    FakeSocket.latest.receive('resync')
    expect(seen.reloads).toBe(1)
  })

  it('stops for good', () => {
    const { stop } = startedClient()
    FakeSocket.latest.drop()
    stop()
    vi.advanceTimersByTime(60_000)
    expect(FakeSocket.all).toHaveLength(1)
  })

  it('ignores what is not an event', () => {
    const { seen } = startedClient()
    FakeSocket.latest.onmessage?.({ data: 'not json' })
    expect(seen.events).toEqual([])
  })
})
