/** Data on screen that something else keeps up to date. */
export abstract class Feed<T> {
  private readonly listeners = new Set<() => void>()
  private onScreen: T

  constructor(first: T) {
    this.onScreen = first
  }

  get current(): T {
    return this.onScreen
  }

  /** Returns how to stop listening. */
  readonly onChange = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  protected change(changes: Partial<T>): void {
    this.onScreen = { ...this.onScreen, ...changes }
    this.listeners.forEach((tell) => tell())
  }
}
