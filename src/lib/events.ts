/** The live events of the server: connecting, reconnecting, and knowing when
 *  something may have been missed. */

export interface ServerEvent {
  seq: number
  type: string
  data: unknown
}

export type ConnectionStatus = 'connecting' | 'open' | 'closed'

export const WAITS_MS = [500, 1000, 2000, 4000, 8000, 10_000] as const
export const LONGEST_WAIT_MS = 10_000
const VARIATION = 0.2

/** The wait before a new attempt, never longer than 10 seconds. It varies a
 *  little, so that several applications don't all return at once. */
export function waitBefore(attempt: number, random: () => number = Math.random): number {
  const base = WAITS_MS[Math.min(attempt, WAITS_MS.length - 1)]!
  const variation = base * VARIATION * (random() * 2 - 1)
  return Math.min(LONGEST_WAIT_MS, Math.round(base + variation))
}

type Listener<T> = (value: T) => void

class Listeners<T> {
  private readonly all = new Set<Listener<T>>()

  add(listener: Listener<T>): () => void {
    this.all.add(listener)
    return () => this.all.delete(listener)
  }

  tell(value: T): void {
    for (const listener of this.all) listener(value)
  }
}

export class EventClient {
  private readonly url: string
  private readonly random: () => number
  private readonly events = new Listeners<ServerEvent>()
  private readonly statuses = new Listeners<ConnectionStatus>()
  private readonly reloads = new Listeners<void>()
  private socket: WebSocket | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private attempt = 0
  private wasConnected = false
  private current: ConnectionStatus = 'connecting'

  constructor(url: string, random: () => number = Math.random) {
    this.url = url
    this.random = random
  }

  get status(): ConnectionStatus {
    return this.current
  }

  /** Returns how to stop. */
  start(): () => void {
    this.connect()
    return () => this.stop()
  }

  onEvent(listener: Listener<ServerEvent>): () => void {
    return this.events.add(listener)
  }

  onStatus(listener: Listener<ConnectionStatus>): () => void {
    return this.statuses.add(listener)
  }

  /** After a `resync` or a reconnection, what is shown may be old. */
  onReloadNeeded(listener: Listener<void>): () => void {
    return this.reloads.add(listener)
  }

  /** Without a connection it is lost: whoever sends it does it again after the
   *  next `hello`. */
  send(message: unknown): void {
    if (this.current === 'open') this.socket?.send(JSON.stringify(message))
  }

  private connect(): void {
    const socket = new WebSocket(this.url)
    this.socket = socket
    const ifCurrent = (action: () => void) => () => socket === this.socket && action()
    socket.onopen = ifCurrent(() => this.opened())
    socket.onclose = ifCurrent(() => this.closed())
    socket.onmessage = ({ data }) => ifCurrent(() => this.received(String(data)))()
  }

  private opened(): void {
    this.attempt = 0
    this.changeStatus('open')
    if (this.wasConnected) this.reloads.tell()
    this.wasConnected = true
  }

  private changeStatus(status: ConnectionStatus): void {
    if (status === this.current) return
    this.current = status
    this.statuses.tell(status)
  }

  private closed(): void {
    this.changeStatus('closed')
    this.timer = setTimeout(() => this.connect(), waitBefore(this.attempt, this.random))
    this.attempt += 1
  }

  private received(text: string): void {
    const event = parseEvent(text)
    if (!event) return
    if (event.type === 'resync') this.reloads.tell()
    this.events.tell(event)
  }

  private stop(): void {
    clearTimeout(this.timer)
    const socket = this.socket
    this.socket = null
    socket?.close()
  }
}

function parseEvent(text: string): ServerEvent | null {
  try {
    return JSON.parse(text) as ServerEvent
  } catch {
    return null
  }
}
