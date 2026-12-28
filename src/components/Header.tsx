import { SERVER_TONES } from '@/lib/systemStatus'
import { es } from '@/strings/es'
import { StateText } from './StateText'
import { useConnection } from './useConnection'

export function Header() {
  const { status } = useConnection()
  return (
    <header className="flex items-center justify-between gap-4 border-b bg-card px-6 py-3">
      <h1 className="text-xl font-bold">{es.appName}</h1>
      <StateText tone={SERVER_TONES[status]}>{es.serverStates[status].text}</StateText>
    </header>
  )
}
