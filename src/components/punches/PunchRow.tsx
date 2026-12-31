import { memo, useEffect, useState } from 'react'
import { Tag } from '@/components/Tag'
import { TableCell, TableRow, TableRowName } from '@/components/ui/table'
import { timeOf } from '@/lib/dates'
import type { Punch } from '@/lib/punches'
import { es } from '@/strings/es'

const NEW_FOR_MS = 4000
const BETWEEN_ROWS_MS = 40
const LAST_ROW_WITH_DELAY = 8

interface PunchRowProps {
  punch: Punch
  hasJustArrived: boolean
  position: number
}

/** It moves only when it appears, and keeps how it did: a row that is already
 *  there stays still when others arrive. */
export const PunchRow = memo(function PunchRow({ punch, hasJustArrived, position }: PunchRowProps) {
  const [arrived] = useState(hasJustArrived)
  const [animationDelay] = useState(() => `${Math.min(position, LAST_ROW_WITH_DELAY) * BETWEEN_ROWS_MS}ms`)
  const isNew = useForAWhile(arrived)
  return (
    <TableRow
      className={`${arrived ? 'arriving' : 'rising'} *:transition-colors *:duration-500 ${isNew ? '*:bg-accent!' : ''}`}
      style={arrived ? undefined : { animationDelay }}
    >
      <TableRowName className="tabular-nums">
        <span className="inline-flex items-center gap-2">
          {timeOf(punch.localTime)}
          {isNew && <Tag look="new">{es.punches.isNew}</Tag>}
        </span>
      </TableRowName>
      <TableCell className="tabular-nums">{punch.employeeNumber}</TableCell>
      <TableCell>{es.punches.kinds[punch.kind]}</TableCell>
      <TableCell>{es.punches.methods[punch.method]}</TableCell>
      <TableCell className="wrap-anywhere">{punch.terminalName}</TableCell>
    </TableRow>
  )
})

function useForAWhile(startsTrue: boolean): boolean {
  const [isTrue, setTrue] = useState(startsTrue)
  useEffect(() => {
    if (!startsTrue) return
    const timer = setTimeout(() => setTrue(false), NEW_FOR_MS)
    return () => clearTimeout(timer)
  }, [startsTrue])
  return isTrue
}
