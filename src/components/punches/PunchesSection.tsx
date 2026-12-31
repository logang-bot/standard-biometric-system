import { Loading } from '@/components/Loading'
import { Message } from '@/components/Message'
import { NoTerminalYet } from '@/components/NoTerminalYet'
import { Page } from '@/components/Page'
import { RetryMessage } from '@/components/RetryMessage'
import { Button } from '@/components/ui/button'
import { useAppData } from '@/components/useAppData'
import { useConnection } from '@/components/useConnection'
import { useServerHealth } from '@/components/useServerHealth'
import { useUser } from '@/components/useSession'
import { countPending } from '@/lib/terminals'
import { usePunches } from '@/lib/usePunches'
import { es } from '@/strings/es'
import { PunchList } from './PunchList'
import { TerminalStrips } from './TerminalStrips'

export function PunchesSection({ onSeeTerminals }: { onSeeTerminals: () => void }) {
  return (
    <Page title={es.sections.punches}>
      <Content onSeeTerminals={onSeeTerminals} />
    </Page>
  )
}

function Content({ onSeeTerminals }: { onSeeTerminals: () => void }) {
  const { status } = useConnection()
  const { terminals, haveTerminalsFailed } = useAppData()
  const { isUpToDate } = useServerHealth()
  const punches = usePunches()
  const { loading, loadFailed, outOfDate } = es.punches

  if (!punches.hasLoaded && (punches.hasFailed || status === 'closed')) {
    return <RetryMessage failure={loadFailed} onRetry={punches.reload} />
  }
  if (!punches.hasLoaded || (!terminals && !haveTerminalsFailed)) {
    return <Loading>{loading}</Loading>
  }
  const approved = terminals?.filter((terminal) => terminal.status === 'approved') ?? []
  const pending = countPending(terminals)
  const hasPunches = punches.days.some((shown) => shown.punches.length > 0)
  const isFirstUse = terminals?.length === 0 && !hasPunches
  const isWaiting = approved.length === 0 && pending > 0 && !hasPunches
  return (
    <>
      {(!isUpToDate || punches.hasFailed) && (
        <Message tone="waiting" title={outOfDate.title}>
          {outOfDate.help}
        </Message>
      )}
      {approved.length > 0 && <TerminalStrips terminals={approved} />}
      {isFirstUse && <NoTerminalYet />}
      {isWaiting && <WaitingForApproval pending={pending} onSeeTerminals={onSeeTerminals} />}
      {!isFirstUse && !isWaiting && <PunchList punches={punches} canArrive={approved.length > 0} />}
    </>
  )
}

function WaitingForApproval({ pending, onSeeTerminals }: { pending: number; onSeeTerminals: () => void }) {
  const { title, help, helpWithoutAdmin, action } = es.punches.waiting
  if (useUser().role !== 'admin') {
    return (
      <Message tone="waiting" title={title(pending)}>
        {helpWithoutAdmin(pending)}
      </Message>
    )
  }
  return (
    <Message tone="waiting" title={title(pending)} action={<Button onClick={onSeeTerminals}>{action}</Button>}>
      {help(pending)}
    </Message>
  )
}
