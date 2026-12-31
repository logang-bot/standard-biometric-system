import { useCallback, type ReactNode } from 'react'
import { useIdle } from '@/lib/useIdle'
import { useSessionChannel } from '@/lib/useSessionChannel'
import { ChoosePasswordScreen } from './access/ChoosePasswordScreen'
import { LoginScreen } from './access/LoginScreen'
import { RecoveryCodeScreen } from './access/RecoveryCodeScreen'
import { ServerWarning } from './access/ServerWarning'
import { SetupScreen } from './access/SetupScreen'
import { useConnection } from './useConnection'
import { endInServer, useSession } from './useSession'

/** Shows the application only to whoever is logged in, and until then what
 *  they have to do first. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const { isSetupNeeded, user, recoveryCode } = useSession()
  useSessionChannel()
  useCloseWhenIdle()

  if (recoveryCode) return <RecoveryCodeScreen {...recoveryCode} />
  if (user) return user.passwordIsTemporary ? <ChoosePasswordScreen /> : children
  if (isSetupNeeded === undefined) return <ServerWarning />
  return isSetupNeeded ? <SetupScreen /> : <LoginScreen />
}

/** Not with a recovery code on screen, because it can't be shown again. */
function useCloseWhenIdle() {
  const { api, session } = useConnection()
  const { user, recoveryCode } = useSession()
  const close = useCallback(() => {
    endInServer(api)
    session.ended('idle')
  }, [api, session])
  useIdle(Boolean(user) && !recoveryCode, close)
}
