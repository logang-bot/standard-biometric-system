import { Database, Server } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { DATABASE_TONES, SERVER_TONES, shownDatabaseState } from '@/lib/systemStatus'
import { useHealth } from '@/lib/useHealth'
import { es } from '@/strings/es'
import { StatusRow } from './StatusRow'
import { useConnection } from './useConnection'

export function SystemStatus() {
  const { status } = useConnection()
  const health = useHealth()
  const database = shownDatabaseState(status, health)
  const version = status === 'open' && health ? es.version(health.version) : undefined

  return (
    <section aria-labelledby="system-status" className="mx-auto w-full max-w-3xl px-6 py-8">
      <h2 id="system-status" className="mb-4 text-2xl font-bold">
        {es.status.title}
      </h2>
      <Card>
        <CardContent role="status">
          <ul className="grid gap-6">
            <StatusRow
              icon={Server}
              name={es.status.server}
              tone={SERVER_TONES[status]}
              state={es.serverStates[status]}
              detail={version}
            />
            <StatusRow
              icon={Database}
              name={es.status.database}
              tone={DATABASE_TONES[database]}
              state={es.databaseStates[database]}
            />
          </ul>
        </CardContent>
      </Card>
    </section>
  )
}
