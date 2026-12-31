import type { FormEvent } from 'react'
import { DialogButtons } from '@/components/forms/DialogButtons'
import { Message } from '@/components/Message'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { calledAs, type Terminal } from '@/lib/terminals'
import { es } from '@/strings/es'
import { useTerminalChange, type Outcome } from './useTerminalChange'

const TEXTS = es.terminals.block

interface BlockDialogProps extends Outcome {
  terminal: Terminal
  onCancel: () => void
}

export function BlockDialog({ terminal, onCancel, ...outcome }: BlockDialogProps) {
  const { isSaving, problem, change } = useTerminalChange(outcome)

  function block(event: FormEvent) {
    event.preventDefault()
    void change(`/api/terminals/${terminal.id}/block`)
  }

  return (
    <form onSubmit={block} className="contents">
      <div className="grid gap-3">
        <DialogTitle>{TEXTS.title(calledAs(terminal))}</DialogTitle>
        <DialogDescription>{TEXTS.help}</DialogDescription>
      </div>
      {problem && <Message tone="failed">{TEXTS.failed}</Message>}
      <DialogButtons texts={TEXTS} look="destructive" isSaving={isSaving} onCancel={onCancel} />
    </form>
  )
}
