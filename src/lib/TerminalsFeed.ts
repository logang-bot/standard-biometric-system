import type { Api } from './api'
import { Feed } from './Feed'
import { inOrder, withChanged, type Terminal } from './terminals'

export interface TerminalsOnScreen {
  /** Undefined until they are loaded for the first time. */
  terminals: Terminal[] | undefined
  haveTerminalsFailed: boolean
}

export class TerminalsFeed extends Feed<TerminalsOnScreen> {
  private readonly api: Api
  private changedWhileAsking: Terminal[] = []

  constructor(api: Api) {
    super({ terminals: undefined, haveTerminalsFailed: false })
    this.api = api
  }

  /** What changes before the answer arrives is newer than the answer. */
  readonly reload = async (): Promise<void> => {
    this.changedWhileAsking = []
    const loaded = await this.api.get<Terminal[]>('/api/terminals').catch(() => undefined)
    const terminals = loaded && this.changedWhileAsking.reduce(withChanged, inOrder(loaded))
    this.change({ terminals: terminals ?? this.current.terminals, haveTerminalsFailed: !loaded })
  }

  readonly changed = (terminal: Terminal): void => {
    this.changedWhileAsking.push(terminal)
    const { terminals } = this.current
    if (terminals) this.change({ terminals: withChanged(terminals, terminal) })
  }
}
