import { vi } from 'vitest'

/** A WebSocket that the test controls. */
export class FakeSocket {
  static all: FakeSocket[] = []
  /** What the server of the test does with a message of the page. */
  static onSent: (message: { type: string; key?: string }) => void = () => {}
  onopen: (() => void) | null = null
  onclose: (() => void) | null = null
  onmessage: ((message: { data: unknown }) => void) | null = null
  isClosed = false
  readonly url: string

  constructor(url: string) {
    this.url = url
    FakeSocket.all.push(this)
  }

  static install(): void {
    FakeSocket.all = []
    FakeSocket.onSent = () => {}
    vi.stubGlobal('WebSocket', FakeSocket)
  }

  static get latest(): FakeSocket {
    return FakeSocket.all.at(-1)!
  }

  send(text: string): void {
    FakeSocket.onSent(JSON.parse(text))
  }

  open(): void {
    this.onopen?.()
  }

  receive(type: string, data: unknown = {}): void {
    this.onmessage?.({ data: JSON.stringify({ seq: 1, type, data }) })
  }

  drop(): void {
    this.onclose?.()
  }

  close(): void {
    this.isClosed = true
  }
}
