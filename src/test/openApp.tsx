import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import App from '@/App'
import type { Terminal } from '@/lib/terminals'
import type { Punch } from '@/lib/punches'
import { FakeServer } from './FakeServer'
import { NOW, terminal } from './data'

export const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms))

/** The whole application at 14:36 of 28 December 2026, not connected yet. */
export function openApp() {
  vi.useFakeTimers()
  letTestingLibraryAdvanceTheClock()
  vi.setSystemTime(NOW)
  const server = FakeServer.install()
  server.gives('GET /api/punches', { day: '2026-12-28', punches: [] })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<App backend={{ kind: 'ready', baseUrl: 'http://127.0.0.1:8080' }} />)
  return { server, user }
}

/** Between actions it waits for a timer, and it only knows how to advance the
 *  clock of Jest. */
function letTestingLibraryAdvanceTheClock() {
  vi.stubGlobal('jest', { advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms) })
}

interface Data {
  terminals?: Terminal[]
  punches?: Punch[]
}

/** The application connected, with these terminals and punches of today. */
export async function openConnectedApp({ terminals = [terminal()], punches = [] }: Data = {}) {
  const app = openApp()
  app.server.gives('GET /api/terminals', terminals)
  app.server.gives('GET /api/punches', { day: '2026-12-28', punches })
  await app.server.connect()
  return app
}

export const section = (name: RegExp | string) =>
  within(screen.getByRole('navigation', { name: 'Secciones' })).getByRole('button', { name })

/** The cells of each row of a table, without its headings. */
export function rowsOf(table: string): string[][] {
  const [, ...rows] = within(screen.getByRole('table', { name: table })).getAllByRole('row')
  return rows.map((row) => [...row.children].map((cell) => cell.textContent ?? ''))
}
