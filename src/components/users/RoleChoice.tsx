import { useId } from 'react'
import { FieldProblem } from '@/components/forms/Field'
import type { FormField } from '@/components/forms/useForm'
import type { Role } from '@/lib/users'
import { es } from '@/strings/es'

const ROLES: readonly Role[] = ['admin', 'hr', 'read_only']

/** One of the three roles, each with what it allows. */
export function RoleChoice({ value, problem, onWrite }: FormField) {
  const id = useId()
  return (
    <fieldset
      role="radiogroup"
      tabIndex={-1}
      aria-invalid={Boolean(problem)}
      aria-describedby={problem ? `${id}-problem` : undefined}
      className="flex min-w-0 flex-col gap-2 rounded-md"
    >
      <legend className="mb-2 font-semibold">{es.users.role}</legend>
      {ROLES.map((role) => (
        <label
          key={role}
          className="flex cursor-pointer items-start gap-3 rounded-md border bg-card px-3 py-1.5 transition-colors duration-200 has-checked:border-primary has-checked:bg-accent"
        >
          <input
            type="radio"
            name={id}
            checked={value === role}
            onChange={() => onWrite(role)}
            aria-labelledby={`${id}-${role}-name`}
            aria-describedby={`${id}-${role}-help`}
            className="mt-1 size-4 shrink-0 accent-primary"
          />
          <span>
            <span id={`${id}-${role}-name`} className="block font-semibold">
              {es.access.roles[role]}
            </span>
            <span id={`${id}-${role}-help`} className="block text-sm text-muted-foreground">
              {es.users.roleHelp[role]}
            </span>
          </span>
        </label>
      ))}
      {problem && <FieldProblem id={`${id}-problem`}>{problem}</FieldProblem>}
    </fieldset>
  )
}
