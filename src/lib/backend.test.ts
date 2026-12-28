import { expect, it } from 'vitest'
import { eventsUrl, readBackendInfo } from './backend'

it('uses the address given by the desktop app', () => {
  expect(readBackendInfo({ baseUrl: 'http://127.0.0.1:9000' })).toEqual({ kind: 'ready', baseUrl: 'http://127.0.0.1:9000' })
})

it('uses the normal address in a browser', () => {
  expect(readBackendInfo()).toEqual({ kind: 'ready', baseUrl: 'http://127.0.0.1:8080' })
})

it('passes on a problem with the settings', () => {
  const failure = { file: '/settings.json', problem: 'damaged' } as const
  expect(readBackendInfo({ settingsError: failure })).toEqual({ kind: 'settingsError', failure })
})

it('makes the address of the live events', () => {
  expect(eventsUrl('http://127.0.0.1:8080')).toBe('ws://127.0.0.1:8080/api/events')
  expect(eventsUrl('https://server')).toBe('wss://server/api/events')
})
