import { useState } from 'react'
import { Table, TableBody, TableCell, TableColumn, TableHeader, TableRow, TableRowName } from '@/components/ui/table'
import { inWords, type ActivityEntry } from '@/lib/activity'
import { risingAfter } from '@/lib/rising'
import { es } from '@/strings/es'

const { columns } = es.history

export function HistoryTable({ entries }: { entries: readonly ActivityEntry[] }) {
  return (
    <Table aria-label={es.sections.history} className="table-fixed">
      <TableHeader>
        <tr>
          <TableColumn className="w-[24%]">{columns.when}</TableColumn>
          <TableColumn className="w-[17%]">{columns.who}</TableColumn>
          <TableColumn className="w-[31%]">{columns.what}</TableColumn>
          <TableColumn className="w-[28%]">{columns.values}</TableColumn>
        </tr>
      </TableHeader>
      <TableBody>
        {entries.map((entry, position) => (
          <HistoryRow key={entry.id} entry={entry} position={position} />
        ))}
      </TableBody>
    </Table>
  )
}

/** The name of who did it and the username that they have today, below. */
function HistoryRow({ entry, position }: { entry: ActivityEntry; position: number }) {
  const [animationDelay] = useState(() => risingAfter(position))
  const { time, date, sentence, values } = inWords(entry, new Date())
  return (
    <TableRow className="rising" style={{ animationDelay }}>
      <TableRowName>
        <span className="block tabular-nums">{time}</span>
        <span className="block text-sm font-normal text-muted-foreground">{date}</span>
      </TableRowName>
      <TableCell className="wrap-anywhere">
        <span className="block">{entry.userName}</span>
        <span className="block text-sm text-muted-foreground">{entry.username}</span>
      </TableCell>
      <TableCell className="wrap-anywhere">{sentence}</TableCell>
      <TableCell className="text-sm wrap-anywhere">
        {values.map((value) => (
          <span key={value} className="block">
            {value}
          </span>
        ))}
      </TableCell>
    </TableRow>
  )
}
