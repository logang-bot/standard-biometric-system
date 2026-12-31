import { useId, type ComponentProps } from 'react'
import { Input } from '@/components/ui/input'

interface FieldProps extends Omit<ComponentProps<'input'>, 'onChange' | 'value'> {
  label: string
  value: string
  problem?: string
  onWrite: (text: string) => void
}

/** A label above its field, and what is wrong with it below. */
export function Field({ label, problem, onWrite, ...input }: FieldProps) {
  const id = useId()
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <Input
        id={id}
        autoComplete="off"
        onChange={(event) => onWrite(event.target.value)}
        aria-invalid={Boolean(problem)}
        aria-describedby={problem ? `${id}-problem` : undefined}
        {...input}
      />
      {problem && <FieldProblem id={`${id}-problem`}>{problem}</FieldProblem>}
    </div>
  )
}

/** Closer to its field than to the next one. */
export function FieldProblem({ id, children }: { id?: string; children: string }) {
  return (
    <p id={id} role="alert" className="-mt-1 text-sm text-destructive-text">
      {children}
    </p>
  )
}
