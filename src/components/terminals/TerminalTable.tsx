import { Table, TableBody, TableColumn, TableHeader } from '@/components/ui/table'
import type { Terminal } from '@/lib/terminals'
import { useNow } from '@/lib/useNow'
import { es } from '@/strings/es'
import { TerminalRow, type Ask } from './TerminalRow'

const { columns } = es.terminals

const WIDTHS = {
  withActions: { name: 'w-[21%]', serialNumber: 'w-[18%]', status: 'w-[28%]', lastContact: 'w-[13%]' },
  withoutActions: { name: 'w-[26%]', serialNumber: 'w-[24%]', status: 'w-[30%]', lastContact: 'w-[20%]' },
}

interface TerminalTableProps {
  terminals: readonly Terminal[]
  /** Without it there is no column of buttons. */
  onAsk?: Ask
}

export function TerminalTable({ terminals, onAsk }: TerminalTableProps) {
  const now = useNow()
  const widths = onAsk ? WIDTHS.withActions : WIDTHS.withoutActions
  return (
    <Table aria-label={es.sections.terminals}>
      <TableHeader>
        <tr>
          <TableColumn className={widths.name}>{columns.name}</TableColumn>
          <TableColumn className={widths.serialNumber}>{columns.serialNumber}</TableColumn>
          <TableColumn className={widths.status}>{columns.status}</TableColumn>
          <TableColumn className={widths.lastContact}>{columns.lastContact}</TableColumn>
          {onAsk && (
            <TableColumn className="w-[20%]">
              <span className="sr-only">{columns.actions}</span>
            </TableColumn>
          )}
        </tr>
      </TableHeader>
      <TableBody>
        {terminals.map((terminal) => (
          <TerminalRow key={terminal.id} terminal={terminal} now={now} onAsk={onAsk} />
        ))}
      </TableBody>
    </Table>
  )
}
