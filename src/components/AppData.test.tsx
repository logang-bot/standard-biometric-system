import { act, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { FakeServer } from '@/test/FakeServer'
import { FakeSocket } from '@/test/FakeSocket'
import { pendingTerminal, terminal, user } from '@/test/data'
import { AppData } from './AppData'
import { ConnectionProvider } from './ConnectionProvider'
import { ServerHealth } from './ServerHealth'
import { useAppData } from './useAppData'
import { useServerHealth } from './useServerHealth'

let server: FakeServer

/** Shows what every section would get. */
function Shown() {
  const { terminals, haveTerminalsFailed } = useAppData()
  const { health, isUpToDate } = useServerHealth()
  const names = terminals?.map(({ name, serialNumber, connected }) => `${name ?? serialNumber} ${connected}`)
  const shown = { database: health?.database.state, names, haveTerminalsFailed, isUpToDate }
  return <output>{JSON.stringify(shown)}</output>
}

const shown = () => JSON.parse(screen.getByRole('status').textContent)

function openApp() {
  render(
    <ConnectionProvider baseUrl="http://127.0.0.1:8080">
      <ServerHealth>
        <AppData>
          <Shown />
        </AppData>
      </ServerHealth>
    </ConnectionProvider>,
  )
}

/** As if someone had already logged in. */
async function connect() {
  await server.connect()
  await server.tells('session.started', user())
}

beforeEach(() => {
  vi.useFakeTimers()
  server = FakeServer.install()
})

it('loads the terminals at once, and again when the session starts in the channel', async () => {
  server.gives('GET /api/terminals', [terminal()])
  openApp()
  expect(shown()).toEqual({ haveTerminalsFailed: false, isUpToDate: false })
  await act(async () => FakeSocket.latest.drop())
  await act(async () => vi.advanceTimersByTime(1000))
  await server.connect()
  expect(server.timesAsked('GET /api/terminals')).toBe(1)
  await server.tells('session.started', user())
  expect(server.timesAsked('GET /api/terminals')).toBe(2)
  expect(shown()).toMatchObject({ database: 'connected', names: ['Entrada principal true'], isUpToDate: true })
})

it('changes only the terminal of an event', async () => {
  server.gives('GET /api/terminals', [terminal(), terminal({ id: 3, name: 'Puerta trasera' })])
  openApp()
  await connect()
  const before = server.timesAsked('GET /api/terminals')
  await server.tells('terminal.changed', terminal({ connected: false }))
  await server.tells('terminal.changed', pendingTerminal())
  expect(shown().names).toEqual(['CQZ7224560417 false', 'Entrada principal false', 'Puerta trasera true'])
  expect(server.timesAsked('GET /api/terminals')).toBe(before)
})

it('an event that arrives before the list is not lost', async () => {
  let answer: (answer: { status: number; body: unknown }) => void = () => {}
  server.handles('GET /api/terminals', () => new Promise((resolve) => (answer = resolve)))
  openApp()
  await connect()
  await server.tells('terminal.changed', terminal({ connected: false }))
  await act(async () => answer({ status: 200, body: [terminal(), terminal({ id: 3, name: 'Puerta trasera' })] }))
  expect(shown().names).toEqual(['Entrada principal false', 'Puerta trasera true'])
})

it('loads everything again after a reconnection, a resync and the return of the database', async () => {
  openApp()
  await connect()
  await server.stops()
  expect(shown().isUpToDate).toBe(false)
  await act(async () => vi.advanceTimersByTime(1000))
  const asked = server.timesAsked('GET /api/terminals')
  await connect()
  expect(server.timesAsked('GET /api/terminals')).toBe(asked + 1)
  await server.tells('resync', {})
  expect(server.timesAsked('GET /api/terminals')).toBe(asked + 2)
  await server.tells('database.changed', { state: 'unavailable' })
  expect(shown().isUpToDate).toBe(false)
  const before = server.timesAsked('GET /api/terminals')
  await server.tells('database.changed', { state: 'connected', schemaVersion: 2 })
  expect(server.timesAsked('GET /api/terminals')).toBe(before + 1)
  expect(shown().isUpToDate).toBe(true)
})

it('says when the terminals could not be loaded, and keeps the ones it had', async () => {
  server.fails('GET /api/terminals')
  openApp()
  await connect()
  expect(shown()).toMatchObject({ haveTerminalsFailed: true })
  server.gives('GET /api/terminals', [terminal()])
  await server.tells('resync', {})
  expect(shown()).toMatchObject({ haveTerminalsFailed: false, names: ['Entrada principal true'] })
  server.fails('GET /api/terminals')
  await server.tells('resync', {})
  expect(shown()).toMatchObject({ haveTerminalsFailed: true, names: ['Entrada principal true'] })
})
