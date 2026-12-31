import type { Api } from './api'
import { Feed } from './Feed'
import { withLoadedDay, type DayOfPunches, type ShownDay } from './punches'

export interface PunchesOnScreen {
  /** The first one is today, once it has loaded. */
  days: readonly ShownDay[]
  hasLoaded: boolean
  hasFailed: boolean
  isBringingEarlier: boolean
  hasNoEarlier: boolean
}

export const RETRY_MS = 5000

const TODAY = '/api/punches'
const BEFORE = `${TODAY}?before=`

const NOTHING_YET: PunchesOnScreen = {
  days: [],
  hasLoaded: false,
  hasFailed: false,
  isBringingEarlier: false,
  hasNoEarlier: false,
}

/** The days of punches on screen, kept up to date. It makes one request at a
 *  time: what is needed meanwhile waits for the next one, so an older answer
 *  can't replace a newer one, and many events don't mean many requests. */
export class PunchesFeed extends Feed<PunchesOnScreen> {
  private readonly api: Api
  private readonly wanted = new Set<string>()
  private isAsking = false
  private isStopped = false
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(api: Api) {
    super(NOTHING_YET)
    this.api = api
  }

  start(): void {
    this.isStopped = false
  }

  stop(): void {
    this.isStopped = true
    clearTimeout(this.timer)
  }

  readonly reload = (): void => {
    const earlier = this.current.days.slice(1).map(({ day }) => pathOf(day))
    this.ask([TODAY, ...earlier])
  }

  /** The server decides which day is today. */
  dayChanged(): void {
    this.ask([TODAY])
  }

  /** New punches were saved in these days. */
  added(days: readonly string[]): void {
    const [newest, oldest] = [this.current.days[0]?.day, this.current.days.at(-1)?.day]
    if (!newest || !oldest) return
    if (days.some((day) => day < oldest)) this.change({ hasNoEarlier: false })
    this.ask(days.filter((day) => oldest <= day && day <= newest).map(pathOf))
  }

  /** Brings the last day with punches before the ones on screen. */
  readonly bringEarlier = (): void => {
    const oldest = this.current.days.at(-1)
    if (!oldest) return
    this.change({ isBringingEarlier: true })
    this.ask([`${BEFORE}${oldest.day}`])
  }

  private async ask(paths: readonly string[]): Promise<void> {
    paths.forEach((path) => this.wanted.add(path))
    if (this.isAsking) return
    this.isAsking = true
    clearTimeout(this.timer)
    while (this.wanted.size > 0 && !this.isStopped) await this.askForWanted()
    this.isAsking = false
  }

  private async askForWanted(): Promise<void> {
    const paths = [...this.wanted]
    this.wanted.clear()
    const answers = await Promise.all(paths.map((path) => this.api.get<DayOfPunches>(path))).catch(() => null)
    if (this.isStopped) return
    if (answers) this.receive(paths, answers)
    else this.tryAgainLater(paths.filter((path) => !path.startsWith(BEFORE)))
  }

  private receive(paths: readonly string[], answers: readonly DayOfPunches[]): void {
    const days = answers.reduce<readonly ShownDay[]>(
      (before, { day, punches }) => (day ? withLoadedDay(before, day, punches) : before),
      this.current.days,
    )
    const asksForEarlier = paths.some((path) => path.startsWith(BEFORE))
    const hasNoEarlier = asksForEarlier ? answers.some(({ day }) => !day) : this.current.hasNoEarlier
    this.change({ days, hasNoEarlier, hasLoaded: true, hasFailed: false, isBringingEarlier: this.wantsEarlier() })
  }

  private wantsEarlier(): boolean {
    return [...this.wanted].some((path) => path.startsWith(BEFORE))
  }

  private tryAgainLater(paths: readonly string[]): void {
    this.change({ hasFailed: true, isBringingEarlier: false })
    this.timer = setTimeout(() => this.ask(paths), RETRY_MS)
  }
}

function pathOf(day: string): string {
  return `${TODAY}?day=${day}`
}
