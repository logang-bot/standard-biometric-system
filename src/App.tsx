import { AppData } from '@/components/AppData'
import { ConnectionProvider } from '@/components/ConnectionProvider'
import { Header } from '@/components/Header'
import { HistorySection } from '@/components/history/HistorySection'
import { Navigation } from '@/components/Navigation'
import { PunchesSection } from '@/components/punches/PunchesSection'
import { ServerHealth } from '@/components/ServerHealth'
import { SessionProvider } from '@/components/SessionProvider'
import { SettingsError } from '@/components/SettingsError'
import { SettingsSection } from '@/components/settings/SettingsSection'
import { SystemStatus } from '@/components/SystemStatus'
import { TerminalsSection } from '@/components/terminals/TerminalsSection'
import { UsersSection } from '@/components/users/UsersSection'
import { useSession } from '@/components/useSession'
import type { BackendInfo } from '@/lib/backend'

export default function App({ backend }: { backend: BackendInfo }) {
  if (backend.kind === 'settingsError') return <SettingsError {...backend.failure} />
  return (
    <ConnectionProvider baseUrl={backend.baseUrl}>
      <ServerHealth>
        <SessionProvider>
          <AppData>
            <Window />
          </AppData>
        </SessionProvider>
      </ServerHealth>
    </ConnectionProvider>
  )
}

function Window() {
  const { section, feed } = useSession()
  return (
    <div className="@container/window flex h-screen flex-col">
      <Header />
      <div className="flex min-h-0 flex-1">
        <Navigation open={section} onOpen={feed.openSection} />
        <main className="min-w-0 flex-1 overflow-y-auto p-8 @max-[900px]/window:p-4">
          {section === 'punches' && <PunchesSection onSeeTerminals={() => feed.openSection('terminals')} />}
          {section === 'terminals' && <TerminalsSection />}
          {section === 'users' && <UsersSection />}
          {section === 'history' && <HistorySection />}
          {section === 'settings' && <SettingsSection />}
          {section === 'system' && <SystemStatus />}
        </main>
      </div>
    </div>
  )
}
