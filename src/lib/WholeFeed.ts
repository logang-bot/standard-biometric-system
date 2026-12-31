import type { Api } from './api'
import { Feed } from './Feed'

export interface Whole<T> {
  /** Undefined until it is loaded for the first time. */
  loaded: T | undefined
  hasFailed: boolean
}

/** Something that the server always gives whole, such as the list of users.
 *  Only the answer to the last request counts. */
export class WholeFeed<T> extends Feed<Whole<T>> {
  private readonly api: Api
  private readonly path: string
  private requests = 0

  constructor(api: Api, path: string) {
    super({ loaded: undefined, hasFailed: false })
    this.api = api
    this.path = path
  }

  readonly reload = async (): Promise<void> => {
    const request = (this.requests += 1)
    const loaded = await this.api.get<T>(this.path).catch(() => undefined)
    if (request !== this.requests) return
    this.change({ loaded: loaded ?? this.current.loaded, hasFailed: !loaded })
  }
}
