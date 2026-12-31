import { SERVER_TONES } from '@/lib/systemStatus'
import { es } from '@/strings/es'
import { StateText } from './StateText'
import { useConnection } from './useConnection'
import { useSession } from './useSession'
import { UserMenu } from './UserMenu'

export function Header() {
  const { status } = useConnection()
  const { user, recoveryCode } = useSession()
  return (
    <header className="flex items-center justify-between gap-4 border-b bg-card px-6 py-3">
      <h1 className="text-xl font-bold">{es.appName}</h1>
      <div className="flex min-w-0 items-center gap-6">
        <span className="shrink-0">
          <StateText tone={SERVER_TONES[status]}>{es.serverStates[status].text}</StateText>
        </span>
        {user && !recoveryCode && <UserMenu user={user} />}
      </div>
    </header>
  )
}
