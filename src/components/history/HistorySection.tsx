import { Loading } from '@/components/Loading'
import { Page } from '@/components/Page'
import { RetryMessage } from '@/components/RetryMessage'
import { Button } from '@/components/ui/button'
import { useActivity, type LoadedActivity } from '@/lib/useActivity'
import { es } from '@/strings/es'
import { HistoryTable } from './HistoryTable'

const TEXTS = es.history

/** Who changed what. Nothing here can be changed. */
export function HistorySection() {
  const activity = useActivity()
  const { entries, hasFailed, retry } = activity
  return (
    <Page title={es.sections.history}>
      {hasFailed && <RetryMessage failure={TEXTS.loadFailed} onRetry={retry} />}
      {!hasFailed && !entries && <Loading>{TEXTS.loading}</Loading>}
      {entries && (
        <>
          <HistoryTable entries={entries} />
          <div className="self-center">
            <Earlier {...activity} />
          </div>
        </>
      )}
    </Page>
  )
}

function Earlier({ hasNoEarlier, isBringingEarlier, bringEarlier }: LoadedActivity) {
  if (hasNoEarlier) return <p className="text-muted-foreground">{TEXTS.noEarlier}</p>
  return (
    <Button onClick={bringEarlier} disabled={isBringingEarlier}>
      {isBringingEarlier ? TEXTS.bringingEarlier : TEXTS.earlier}
    </Button>
  )
}
