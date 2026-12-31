import { act } from '@testing-library/react'
import { vi } from 'vitest'
import { FakeSocket } from './FakeSocket'

type Answer = { status: number; body: unknown }
type Handler = (body: unknown) => Answer | Promise<Answer>

const ADDRESS = 'http://127.0.0.1:8080'

export const failure = (status: number, code: string): Answer => ({ status, body: { error: { code } } })

/** The server's side of a test: what it answers, and what it was asked. */
export class FakeServer {
  readonly asked: string[] = []
  private readonly handlers = new Map<string, Handler>()

  static install(): FakeServer {
    const server = new FakeServer()
    FakeSocket.install()
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => server.receive(url, init))
    server.gives('GET /api/health', { version: '0.1.0', database: { state: 'connected' } })
    server.gives('GET /api/terminals', [])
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

  /** Accepts the connection of the page, which then loads its data. */
  async connect(state = 'connected'): Promise<void> {
    await act(async () => {
      FakeSocket.latest.open()
      FakeSocket.latest.receive('hello', { version: '0.1.0', database: { state } })
    })
  }

  async tells(type: string, data: unknown): Promise<void> {
    await act(async () => FakeSocket.latest.receive(type, data))
  }

  /** Cuts the connection. The page tries again a moment later. */
  async stops(): Promise<void> {
    await act(async () => FakeSocket.latest.drop())
  }

  private async receive(url: string, init?: RequestInit): Promise<Response> {
    const request = `${init?.method ?? 'GET'} ${url.replace(ADDRESS, '')}`
    this.asked.push(request)
    const handler = this.handlers.get(request)
    if (!handler) throw new TypeError(`the test has no answer for ${request}`)
    const { status, body } = await handler(init?.body ? JSON.parse(String(init.body)) : undefined)
    return new Response(JSON.stringify(body), { status })
  }
}
