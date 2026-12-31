import { Clock } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { Button } from '@/components/ui/button'
import type { LoadedPunches } from '@/lib/usePunches'
import { es } from '@/strings/es'
import { EarlierDay, PunchTable, TodayHeading } from './PunchDay'

interface PunchListProps {
  punches: LoadedPunches
  /** Whether some terminal can send punches. */
  canArrive: boolean
}

/** Today's punches, and below them the earlier days that were asked for. */
export function PunchList({ punches, canArrive }: PunchListProps) {
  const [today, ...earlier] = punches.days
  if (!today) return null
  const isEmpty = today.punches.length === 0
  const isAlone = isEmpty && earlier.length === 0 && !punches.hasNoEarlier
  return (
    <>
      <section className="flex flex-col gap-3">
        <TodayHeading {...today} />
        {isEmpty ? (
          <EmptyState icon={Clock} title={es.punches.noneToday} action={isAlone && <EarlierButton punches={punches} />}>
            {canArrive && es.punches.noneTodayHelp}
          </EmptyState>
        ) : (
          <PunchTable shown={today} />
        )}
      </section>
      {earlier.map((shown) => (
        <EarlierDay key={shown.day} shown={shown} />
      ))}
      {!isAlone && (
        <div className="self-center">
          <EarlierButton punches={punches} />
        </div>
      )}
    </>
  )
}

function EarlierButton({ punches }: { punches: LoadedPunches }) {
  const { hasNoEarlier, isBringingEarlier, bringEarlier } = punches
  if (hasNoEarlier) return <p className="text-muted-foreground">{es.punches.noEarlier}</p>
  return (
    <Button onClick={bringEarlier} disabled={isBringingEarlier}>
      {isBringingEarlier ? es.punches.bringingEarlier : es.punches.earlier}
    </Button>
  )
}
