import { Database, Server } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { DATABASE_TONES, SERVER_TONES, shownDatabaseState } from '@/lib/systemStatus'
import { es } from '@/strings/es'
import { Page } from './Page'
import { StatusRow } from './StatusRow'
import { useAppData } from './useAppData'
import { useConnection } from './useConnection'

export function SystemStatus() {
  const { status } = useConnection()
  const { health } = useAppData()
  const database = shownDatabaseState(status, health)
  const version = status === 'open' && health ? es.version(health.version) : undefined

  return (
    <Page title={es.sections.system}>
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
    </Page>
  )
}
