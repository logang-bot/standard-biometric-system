import { useRef, useState, type FormEvent } from 'react'
import { Address } from '@/components/Address'
import { DialogButtons } from '@/components/forms/DialogButtons'
import { Field } from '@/components/forms/Field'
import { Message } from '@/components/Message'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import type { Terminal } from '@/lib/terminals'
import { es } from '@/strings/es'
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
  const { isSaving, problem, setProblem, change } = useTerminalChange(outcome)
  const nameProblem = problem && NAME_PROBLEMS[problem]

  function approve(event: FormEvent) {
    event.preventDefault()
    field.current?.focus()
    if (name.trim()) void change(`/api/terminals/${terminal.id}/approve`, { name: name.trim() })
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
      <Field
        ref={field}
        label={TEXTS.name}
        maxLength={LONGEST_NAME}
        placeholder={TEXTS.example}
        value={name}
        problem={nameProblem}
        onWrite={write}
      />
      {problem && !nameProblem && <Message tone="failed">{TEXTS.failed}</Message>}
      <DialogButtons texts={{ confirm: TEXTS.title, saving: TEXTS.saving }} isSaving={isSaving} onCancel={onCancel} />
    </form>
  )
}
