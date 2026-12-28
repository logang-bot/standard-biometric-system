import { ConnectionProvider } from '@/components/ConnectionProvider'
import { Header } from '@/components/Header'
import { SettingsError } from '@/components/SettingsError'
import { SystemStatus } from '@/components/SystemStatus'
import type { BackendInfo } from '@/lib/backend'

export default function App({ backend }: { backend: BackendInfo }) {
  if (backend.kind === 'settingsError') return <SettingsError {...backend.failure} />
  return (
    <ConnectionProvider baseUrl={backend.baseUrl}>
      <Header />
      <main>
        <SystemStatus />
      </main>
    </ConnectionProvider>
  )
}
