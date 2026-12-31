import { useState } from 'react'
import { AppData } from '@/components/AppData'
import { ConnectionProvider } from '@/components/ConnectionProvider'
import { Header } from '@/components/Header'
import { Navigation } from '@/components/Navigation'
import { PunchesSection } from '@/components/punches/PunchesSection'
import type { SectionName } from '@/components/sections'
import { SettingsError } from '@/components/SettingsError'
import { SystemStatus } from '@/components/SystemStatus'
import { TerminalsSection } from '@/components/terminals/TerminalsSection'
import type { BackendInfo } from '@/lib/backend'

export default function App({ backend }: { backend: BackendInfo }) {
  if (backend.kind === 'settingsError') return <SettingsError {...backend.failure} />
  return (
    <ConnectionProvider baseUrl={backend.baseUrl}>
      <AppData>
        <Window />
      </AppData>
    </ConnectionProvider>
  )
}

function Window() {
  const [open, setOpen] = useState<SectionName>('punches')
  return (
    <div className="@container/window flex h-screen flex-col">
      <Header />
      <div className="flex min-h-0 flex-1">
        <Navigation open={open} onOpen={setOpen} />
        <main className="min-w-0 flex-1 overflow-y-auto p-8 @max-[900px]/window:p-4">
          {open === 'punches' && <PunchesSection onSeeTerminals={() => setOpen('terminals')} />}
          {open === 'terminals' && <TerminalsSection />}
          {open === 'system' && <SystemStatus />}
        </main>
      </div>
    </div>
  )
}
