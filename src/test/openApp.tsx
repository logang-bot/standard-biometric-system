import { act, render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { vi } from 'vitest'
import App from '@/App'
import type { Terminal } from '@/lib/terminals'
import type { Punch } from '@/lib/punches'
import type { User } from '@/lib/users'
import { FakeServer } from './FakeServer'
import { NOW, terminal, user as ana } from './data'

export const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms))

/** The answer of the server has arrived. */
export const answered = () => wait(0)

/** The whole application at 14:36 of 28 December 2026, not connected yet. */
export function openApp(now = NOW) {
  vi.useFakeTimers()
  letTestingLibraryAdvanceTheClock()
  vi.setSystemTime(now)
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

/** Writes a right username and password in the login. */
export async function logIn(user: UserEvent) {
  await fillIn(user, screen, { Usuario: 'ana.rojas', Contraseña: 'una clave' })
  await user.keyboard('{Enter}')
  await answered()
}

/** Pastes each text in the field with that label, which is much faster than
 *  writing it. */
export async function fillIn(
  user: UserEvent,
  where: Pick<typeof screen, 'getByLabelText'>,
  texts: Record<string, string>,
) {
  for (const [label, text] of Object.entries(texts)) {
    await user.clear(where.getByLabelText(label))
    await user.paste(text)
  }
}

interface Data {
  as?: User
  terminals?: Terminal[]
  punches?: Punch[]
  now?: string
}

/** The application connected and in use by an admin, or by someone else, with
 *  these terminals and punches of today. */
export async function openConnectedApp({ as = ana(), terminals = [terminal()], punches = [], now }: Data = {}) {
  const app = openApp(now)
  app.server.loggedIn = as
  app.server.gives('GET /api/terminals', terminals)
  app.server.gives('GET /api/punches', { day: '2026-12-28', punches })
  await app.server.connect()
  await logIn(app.user)
  return app
}

export const main = () => within(screen.getByRole('main'))

export const dialog = () => within(screen.getByRole('dialog'))

export const heading = (name: string) => screen.getByRole('heading', { level: 2, name })

export const section = (name: RegExp | string) =>
  within(screen.getByRole('navigation', { name: 'Secciones' })).getByRole('button', { name })

/** The cells of each row of a table, without its headings. */
export function rowsOf(table: string): string[][] {
  const [, ...rows] = within(screen.getByRole('table', { name: table })).getAllByRole('row')
  return rows.map((row) => [...row.children].map((cell) => cell.textContent ?? ''))
}
