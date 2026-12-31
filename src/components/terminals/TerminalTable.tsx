import { Table, TableBody, TableColumn, TableHeader } from '@/components/ui/table'
import type { Terminal } from '@/lib/terminals'
import { useNow } from '@/lib/useNow'
import { es } from '@/strings/es'
import { TerminalRow, type Action } from './TerminalRow'

const { columns } = es.terminals

interface TerminalTableProps {
  terminals: readonly Terminal[]
  onAsk: (action: Action, terminal: Terminal, button: HTMLElement) => void
}

export function TerminalTable({ terminals, onAsk }: TerminalTableProps) {
  const now = useNow()
  return (
    <Table aria-label={es.sections.terminals}>
      <TableHeader>
        <tr>
          <TableColumn className="w-[21%]">{columns.name}</TableColumn>
          <TableColumn className="w-[18%]">{columns.serialNumber}</TableColumn>
          <TableColumn className="w-[28%]">{columns.status}</TableColumn>
          <TableColumn className="w-[13%]">{columns.lastContact}</TableColumn>
          <TableColumn className="w-[20%]">
            <span className="sr-only">{columns.actions}</span>
          </TableColumn>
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
