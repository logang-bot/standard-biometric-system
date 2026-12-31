import { act } from '@testing-library/react'
import { vi } from 'vitest'
import type { User } from '@/lib/users'
import { user } from './data'
import { FakeSocket } from './FakeSocket'

type Answer = { status: number; body: unknown }
type Handler = (body: unknown) => Answer | Promise<Answer>

const ADDRESS = 'http://127.0.0.1:8080'

/** The one of the only session that this server knows. */
export const KEY = 'the key of the session'

export const failure = (status: number, code: string): Answer => ({ status, body: { error: { code } } })

/** The server's side of a test: what it answers, and what it was asked. */
export class FakeServer {
  readonly asked: string[] = []
  /** With what each request was sent, in the same order. */
  readonly keys: (string | undefined)[] = []
  readonly sentBodies: unknown[] = []
  /** Whose session it is, or nobody's if it ended. */
  loggedIn: User | undefined = user()
  private readonly handlers = new Map<string, Handler>()

  static install(): FakeServer {
    const server = new FakeServer()
    FakeSocket.install()
    FakeSocket.onSent = ({ type, key }) => type === 'session' && server.startSession(key)
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => server.receive(url, init))
    server.gives('GET /api/health', { version: '0.1.0', database: { state: 'connected' } })
    server.gives('GET /api/setup', { needed: false })
    server.gives('GET /api/terminals', [])
    server.handles('POST /api/session', () => ({ status: 200, body: { key: KEY, user: server.loggedIn } }))
    server.handles('DELETE /api/session', () => ({ status: 204, body: undefined }))
    return server
  }

  /** From now on, this request gets this data. */
  gives(request: string, body: unknown): void {
    this.handlers.set(request, () => ({ status: 200, body }))
  }

  fails(request: string, status = 503, code = 'database_unavailable'): void {
    this.handlers.set(request, () => failure(status, code))
  }

  handles(request: string, handler: Handler): void {
    this.handlers.set(request, handler)
  }

  timesAsked(request: string): number {
    return this.asked.filter((one) => one === request).length
  }

  /** What was sent the last time that this was asked. */
  sentTo(request: string): unknown {
    return this.sentBodies[this.asked.lastIndexOf(request)]
  }

  /** Accepts the connection of the page. */
  async connect(state = 'connected'): Promise<void> {
    await act(async () => {
      FakeSocket.latest.open()
      FakeSocket.latest.receive('hello', { version: '0.1.0', database: { state } })
    })
  }

  async tells(type: string, data: unknown = {}): Promise<void> {
    await act(async () => FakeSocket.latest.receive(type, data))
  }

  /** Cuts the connection. The page tries again a moment later. */
  async stops(): Promise<void> {
    await act(async () => FakeSocket.latest.drop())
  }

  private startSession(key: string | undefined): void {
    const isOpen = key === KEY && this.loggedIn
    FakeSocket.latest.receive(isOpen ? 'session.started' : 'session.ended', isOpen ? this.loggedIn : {})
  }

  private async receive(url: string, init?: RequestInit): Promise<Response> {
    const request = `${init?.method ?? 'GET'} ${url.replace(ADDRESS, '')}`
    this.asked.push(request)
    this.keys.push(new Headers(init?.headers).get('authorization') ?? undefined)
    this.sentBodies.push(init?.body ? JSON.parse(String(init.body)) : undefined)
    const handler = this.handlers.get(request)
    if (!handler) throw new TypeError(`the test has no answer for ${request}`)
    const { status, body } = await handler(this.sentBodies.at(-1))
    return new Response(body === undefined ? null : JSON.stringify(body), { status })
  }
}
