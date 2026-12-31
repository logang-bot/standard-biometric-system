import { useRef, useState, type FormEvent } from 'react'
import { Address } from '@/components/Address'
import { Message } from '@/components/Message'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import type { Terminal } from '@/lib/terminals'
import { es } from '@/strings/es'
import { DialogButtons } from './DialogButtons'
import { useTerminalChange, type Outcome } from './useTerminalChange'

const TEXTS = es.terminals.approve
const LONGEST_NAME = 60

const NAME_PROBLEMS: Record<string, string | undefined> = {
  invalid_name: es.errors.invalid_name,
  name_taken: es.errors.name_taken,
}

interface ApproveDialogProps extends Outcome {
  terminal: Terminal
  onCancel: () => void
}

export function ApproveDialog({ terminal, onCancel, ...outcome }: ApproveDialogProps) {
  const [name, setName] = useState(terminal.name ?? '')
  const field = useRef<HTMLInputElement>(null)
  const { isSaving, problem, setProblem, save } = useTerminalChange(outcome)
  const nameProblem = problem && NAME_PROBLEMS[problem]

  function approve(event: FormEvent) {
    event.preventDefault()
    field.current?.focus()
    if (name.trim()) void save(`/api/terminals/${terminal.id}/approve`, { name: name.trim() })
    else setProblem('invalid_name')
  }

  function write(text: string) {
    setName(text)
    setProblem(undefined)
  }

  return (
    <form noValidate onSubmit={approve} className="contents">
      <div className="grid gap-3">
        <DialogTitle>{TEXTS.title}</DialogTitle>
        <DialogDescription>{TEXTS.help}</DialogDescription>
        <p>
          <Address>{terminal.serialNumber}</Address>
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="terminal-name" className="font-semibold">
          {TEXTS.name}
        </label>
        <Input
          ref={field}
          id="terminal-name"
          autoComplete="off"
          maxLength={LONGEST_NAME}
          placeholder={TEXTS.example}
          value={name}
          onChange={(event) => write(event.target.value)}
          aria-invalid={Boolean(nameProblem)}
          aria-describedby={nameProblem ? 'terminal-name-problem' : undefined}
        />
        {nameProblem && (
          <p id="terminal-name-problem" role="alert" className="text-destructive-text">
            {nameProblem}
          </p>
        )}
      </div>
      {problem && !nameProblem && <Message tone="failed">{TEXTS.failed}</Message>}
      <DialogButtons
        look="primary"
        confirm={TEXTS.title}
        saving={TEXTS.saving}
        isSaving={isSaving}
        onCancel={onCancel}
      />
    </form>
  )
}
