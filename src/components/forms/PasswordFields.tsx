import { es } from '@/strings/es'
import { Field } from './Field'
import type { FormField } from './useForm'

export interface PasswordValues extends Record<string, string> {
  password: string
  repeated: string
}

const LONGEST_PASSWORD = 128

interface PasswordFieldsProps {
  label: string
  autoFocus?: boolean
  field: (name: 'password' | 'repeated') => FormField
}

/** Someone chooses a password by writing it twice, because they can't see it. */
export function PasswordFields({ label, autoFocus, field }: PasswordFieldsProps) {
  const both = { type: 'password', autoComplete: 'new-password', maxLength: LONGEST_PASSWORD }
  return (
    <>
      <Field autoFocus={autoFocus} label={label} {...field('password')} {...both} />
      <Field label={es.access.fields.repeated} {...field('repeated')} {...both} />
    </>
  )
}
