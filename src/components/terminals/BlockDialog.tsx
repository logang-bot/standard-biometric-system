import type { FormEvent } from 'react'
import { Message } from '@/components/Message'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { calledAs, type Terminal } from '@/lib/terminals'
import { es } from '@/strings/es'
import { DialogButtons } from './DialogButtons'
import { useTerminalChange, type Outcome } from './useTerminalChange'

const TEXTS = es.terminals.block

interface BlockDialogProps extends Outcome {
  terminal: Terminal
  onCancel: () => void
}

export function BlockDialog({ terminal, onCancel, ...outcome }: BlockDialogProps) {
  const { isSaving, problem, save } = useTerminalChange(outcome)

  function block(event: FormEvent) {
    event.preventDefault()
    void save(`/api/terminals/${terminal.id}/block`)
  }

  return (
    <form onSubmit={block} className="contents">
      <div className="grid gap-3">
        <DialogTitle>{TEXTS.title(calledAs(terminal))}</DialogTitle>
        <DialogDescription>{TEXTS.help}</DialogDescription>
      </div>
      {problem && <Message tone="failed">{TEXTS.failed}</Message>}
      <DialogButtons
        look="destructive"
        confirm={TEXTS.confirm}
        saving={TEXTS.saving}
        isSaving={isSaving}
        onCancel={onCancel}
      />
    </form>
  )
}
