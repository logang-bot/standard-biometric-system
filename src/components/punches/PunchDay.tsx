import { Table, TableBody, TableColumn, TableHeader } from '@/components/ui/table'
import { capitalized, dateInWords } from '@/lib/dates'
import type { ShownDay } from '@/lib/punches'
import { es } from '@/strings/es'
import { PunchRow } from './PunchRow'

const { columns, count: countOf, tableOf, tableOfToday, today, unit } = es.punches

/** Today is the first thing to read, so its date and its count are bigger. */
export function TodayHeading({ day, punches }: ShownDay) {
  const afterTheCount = ` ${unit(punches.length)}`
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div>
        <p className="text-muted-foreground">{today}</p>
        <h3 className="text-xl font-bold">{capitalized(dateInWords(day, new Date()))}</h3>
      </div>
      <p role="status" className="text-muted-foreground">
        <span className="text-3xl font-bold text-foreground">{punches.length}</span>
        {afterTheCount}
      </p>
    </div>
  )
}

export function EarlierDay({ shown }: { shown: ShownDay }) {
  const date = dateInWords(shown.day, new Date())
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <h3 className="text-lg font-bold">{capitalized(date)}</h3>
        <span className="text-muted-foreground">{countOf(shown.punches.length)}</span>
      </div>
      <PunchTable label={tableOf(date)} shown={shown} />
    </section>
  )
}

export function PunchTable({ label = tableOfToday, shown }: { label?: string; shown: ShownDay }) {
  return (
    <Table aria-label={label} className="table-fixed">
      <TableHeader>
        <tr>
          <TableColumn className="w-[20%]">{columns.time}</TableColumn>
          <TableColumn className="w-[18%]">{columns.employee}</TableColumn>
          <TableColumn className="w-[16%]">{columns.kind}</TableColumn>
          <TableColumn className="w-[17%]">{columns.method}</TableColumn>
          <TableColumn className="w-[29%]">{columns.terminal}</TableColumn>
        </tr>
      </TableHeader>
      <TableBody>
        {shown.punches.map((punch, position) => (
          <PunchRow key={punch.id} punch={punch} hasJustArrived={shown.newIds.has(punch.id)} position={position} />
        ))}
      </TableBody>
    </Table>
  )
}
