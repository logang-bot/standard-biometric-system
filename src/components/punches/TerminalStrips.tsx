import { FingerprintPattern } from 'lucide-react'
import { StateText } from '@/components/StateText'
import { useServerHealth } from '@/components/useServerHealth'
import { shownConnection } from '@/lib/terminalConnection'
import { calledAs, type Terminal } from '@/lib/terminals'
import { useNow } from '@/lib/useNow'
import { es } from '@/strings/es'

/** Each approved terminal and whether it is connected, because an empty list
 *  means something different when one isn't. */
export function TerminalStrips({ terminals }: { terminals: readonly Terminal[] }) {
  const now = useNow()
  return (
    <ul className="flex flex-col gap-2">
      {terminals.map((terminal) => (
        <TerminalStrip key={terminal.id} terminal={terminal} now={now} />
      ))}
    </ul>
  )
}

function TerminalStrip({ terminal, now }: { terminal: Terminal; now: Date }) {
  const { isUpToDate } = useServerHealth()
  const { tone, text, lastContact } = shownConnection(terminal, now, isUpToDate)
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-md border bg-card p-4">
      <FingerprintPattern aria-hidden className="size-6 shrink-0 text-muted-foreground" />
      <span className="font-semibold">{calledAs(terminal)}</span>
      <StateText tone={tone}>{text}</StateText>
      <span className="ml-auto text-sm text-muted-foreground">{es.terminals.lastContact(lastContact)}</span>
      {tone === 'waiting' && <p className="basis-full pl-9">{es.terminals.missingPunches}</p>}
    </li>
  )
}
