import type { KeyHolder } from './api'
import { Feed } from './Feed'
import { canOpen, FIRST_SECTION, type SectionName } from './sections'
import type { User } from './users'

/** The answer of logging in, of the setup and of using the recovery code. */
export interface Opened {
  key: string
  user: User
  recoveryCode?: string
}

/** Why nobody is logged in any more, when it has to be said. */
export type Farewell = 'idle' | 'ended' | 'setupDone'

export interface RecoveryCode {
  code: string
  username: string
  /** Another one was written down before, and no longer works. */
  replacesAnother: boolean
}

export interface SessionOnScreen {
  /** Undefined until the server says it. */
  isSetupNeeded: boolean | undefined
  user: User | undefined
  farewell: Farewell | undefined
  /** It stays on screen until someone has written it down, even if the session
   *  ends meanwhile. */
  recoveryCode: RecoveryCode | undefined
  section: SectionName
}

const NOBODY_YET: SessionOnScreen = {
  isSetupNeeded: undefined,
  user: undefined,
  farewell: undefined,
  recoveryCode: undefined,
  section: FIRST_SECTION,
}

/** Who is using this window. The key is only here, in memory: closing the
 *  window or reloading the page asks for the login again. */
export class SessionFeed extends Feed<SessionOnScreen> implements KeyHolder {
  private openKey: string | undefined
  private lastUserId: number | undefined

  constructor() {
    super(NOBODY_YET)
  }

  get key(): string | undefined {
    return this.openKey
  }

  readonly learnSetup = (isSetupNeeded: boolean): void => this.change({ isSetupNeeded })

  /** The setup was done in another window. */
  readonly setupWasDone = (): void => this.change({ isSetupNeeded: false, farewell: 'setupDone' })

  /** Whoever was here before returns to their section. Anyone else starts. */
  readonly opened = ({ key, user, recoveryCode }: Opened): void => {
    this.openKey = key
    const section = user.id === this.lastUserId ? this.current.section : FIRST_SECTION
    const { isSetupNeeded: wasSetup } = this.current
    this.change({ section, isSetupNeeded: false, farewell: undefined })
    this.changed(user)
    if (recoveryCode) this.showCode(recoveryCode, !wasSetup)
  }

  readonly changed = (user: User): void => {
    const { section } = this.current
    this.change({ user, section: canOpen(user.role, section) ? section : FIRST_SECTION })
  }

  readonly showCode = (code: string, replacesAnother: boolean): void => {
    const { user } = this.current
    if (user) this.change({ recoveryCode: { code, username: user.username, replacesAnother } })
  }

  readonly wroteCodeDown = (): void => this.change({ recoveryCode: undefined })

  readonly openSection = (section: SectionName): void => this.change({ section })

  /** Forgets everything of the session. Without a farewell, they left. */
  readonly ended = (farewell?: Farewell): void => {
    if (!this.openKey) return
    this.openKey = undefined
    this.lastUserId = farewell ? this.current.user?.id : undefined
    this.change({ user: undefined, farewell })
  }

  /** The server no longer accepts this key. */
  readonly rejected = (key: string): void => {
    if (key === this.openKey) this.ended('ended')
  }
}
