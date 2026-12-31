import type { ActivityEntry, ActivityPage } from './activity'
import type { Api } from './api'
import { Feed } from './Feed'

export interface ActivityOnScreen {
  /** Undefined until they are loaded for the first time. */
  entries: readonly ActivityEntry[] | undefined
  hasFailed: boolean
  isBringingEarlier: boolean
  hasNoEarlier: boolean
}

const NOTHING_YET: ActivityOnScreen = {
  entries: undefined,
  hasFailed: false,
  isBringingEarlier: false,
  hasNoEarlier: false,
}

const NEWEST = '/api/activity'

/** The changes on screen, with the newest first. */
export class ActivityFeed extends Feed<ActivityOnScreen> {
  private readonly api: Api
  private isAsking = false
  private failed: () => Promise<void> = () => this.loadNewest()

  constructor(api: Api) {
    super(NOTHING_YET)
    this.api = api
  }

  /** What was brought before stays, if the newest ones reach it. */
  readonly loadNewest = (): Promise<void> =>
    this.ask(NEWEST, this.loadNewest, ({ entries, hasEarlier }) => {
      const known = this.current.entries ?? []
      const oldest = entries.at(-1)?.id ?? 0
      const reachesKnown = known.some(({ id }) => id >= oldest)
      const earlier = reachesKnown ? known.filter(({ id }) => id < oldest) : []
      const hasNoEarlier = reachesKnown && earlier.length > 0 ? this.current.hasNoEarlier : !hasEarlier
      this.change({ entries: [...entries, ...earlier], hasNoEarlier })
    })

  /** From the oldest one on screen, so that a change made meanwhile doesn't
   *  move the rest. */
  readonly bringEarlier = async (): Promise<void> => {
    const known = this.current.entries ?? []
    this.change({ isBringingEarlier: true })
    await this.ask(`${NEWEST}?before=${known.at(-1)?.id}`, this.bringEarlier, ({ entries, hasEarlier }) =>
      this.change({ entries: [...known, ...entries], hasNoEarlier: !hasEarlier }),
    )
    this.change({ isBringingEarlier: false })
  }

  readonly retry = (): Promise<void> => this.failed()

  /** One request at a time. */
  private async ask(path: string, again: () => Promise<void>, show: (page: ActivityPage) => void): Promise<void> {
    if (this.isAsking) return
    this.isAsking = true
    const page = await this.api.get<ActivityPage>(path).catch(() => undefined)
    this.isAsking = false
    this.failed = again
    this.change({ hasFailed: !page })
    if (page) show(page)
  }
}
