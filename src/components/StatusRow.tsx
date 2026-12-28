import type { LucideIcon } from 'lucide-react'
import type { Tone } from '@/lib/systemStatus'
import { StateText } from './StateText'

interface StatusRowProps {
  icon: LucideIcon
  name: string
  tone: Tone
  state: { text: string; help?: string }
  detail?: string
}

/** One part of the system: its state, and what to do when it isn't working. */
export function StatusRow({ icon: Icon, name, tone, state, detail }: StatusRowProps) {
  return (
    <li className="grid grid-cols-[1.5rem_10rem_1fr_auto] items-center gap-x-3 gap-y-2">
      <Icon aria-hidden className="size-6 text-muted-foreground" />
      <span className="font-semibold">{name}</span>
      <StateText tone={tone}>{state.text}</StateText>
      {detail && <span className="text-sm text-muted-foreground">{detail}</span>}
      {state.help && <p className="measure col-span-2 col-start-3 leading-relaxed">{state.help}</p>}
    </li>
  )
}
