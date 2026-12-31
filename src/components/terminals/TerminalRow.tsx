import { Ban } from 'lucide-react'
import { StateText } from '@/components/StateText'
import { Tag } from '@/components/Tag'
import { Button } from '@/components/ui/button'
import { TableCell, TableRow, TableRowName } from '@/components/ui/table'
import { useServerHealth } from '@/components/useServerHealth'
import { shownConnection } from '@/lib/terminalConnection'
import { calledAs, type Terminal, type TerminalStatus } from '@/lib/terminals'
import { es } from '@/strings/es'

export type Action = 'approve' | 'block'

export type Ask = (action: Action, terminal: Terminal, button: HTMLElement) => void

const ACTIONS: Record<TerminalStatus, readonly Action[]> = {
  pending: ['approve', 'block'],
  approved: ['block'],
  blocked: ['approve'],
}

/** One of this length stays in one line, to compare it with the label of the
 *  device. */
const USUAL_SERIAL_NUMBER = 16

interface TerminalRowProps {
  terminal: Terminal
  now: Date
  /** Only an admin can ask for something. */
  onAsk?: Ask
}

export function TerminalRow({ terminal, now, onAsk }: TerminalRowProps) {
  const { isUpToDate } = useServerHealth()
  const { tone, text, lastContact } = shownConnection(terminal, now, isUpToDate)
  const { name, status, serialNumber } = terminal
  const isUsual = serialNumber.length <= USUAL_SERIAL_NUMBER
  return (
    <TableRow>
      <TableRowName className={name ? 'wrap-anywhere' : 'font-normal text-muted-foreground'}>
        <span className="block @min-[1250px]/window:min-w-34">{name ?? es.terminals.unnamed}</span>
      </TableRowName>
      <TableCell className={`tabular-nums select-text ${isUsual ? 'whitespace-nowrap' : 'wrap-anywhere'}`}>
        {serialNumber}
      </TableCell>
      <TableCell>
        <div className="flex flex-col items-start gap-1 @min-[1250px]/window:min-w-62">
          <Tag look={status === 'pending' ? 'waiting' : 'usual'}>
            {status === 'blocked' && <Ban aria-hidden />}
            {es.terminals.statuses[status]}
          </Tag>
          {status === 'approved' && <StateText tone={tone}>{text}</StateText>}
        </div>
      </TableCell>
      <TableCell className="text-sm text-muted-foreground tabular-nums">{lastContact}</TableCell>
      {onAsk && (
        <TableCell className="py-1 text-right">
          <div className="flex justify-end gap-2 @max-[1250px]/window:flex-wrap">
            {ACTIONS[status].map((action) => (
              <Button
                key={action}
                aria-label={es.terminals[action].actionOn(calledAs(terminal))}
                onClick={({ currentTarget }) => onAsk(action, terminal, currentTarget)}
              >
                {es.terminals[action].action}
              </Button>
            ))}
          </div>
        </TableCell>
      )}
    </TableRow>
  )
}
