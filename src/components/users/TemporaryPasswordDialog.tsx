import { DialogButtons } from '@/components/forms/DialogButtons'
import { Form } from '@/components/forms/Form'
import { FormProblem } from '@/components/forms/FormProblem'
import { Pair } from '@/components/forms/Pair'
import { PasswordFields, type PasswordValues } from '@/components/forms/PasswordFields'
import { useForm } from '@/components/forms/useForm'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useConnection } from '@/components/useConnection'
import { passwordProblems } from '@/lib/checks'
import type { User } from '@/lib/users'
import { es } from '@/strings/es'
import type { UserDialogProps } from './NewUserDialog'

const TEXTS = es.users.password
const EMPTY: PasswordValues = { password: '', repeated: '' }

export function TemporaryPasswordDialog({ user, onCancel, onSaved }: UserDialogProps & { user: User }) {
  const { api } = useConnection()
  const given = useForm({
    first: EMPTY,
    check: passwordProblems,
    send: ({ password }) => api.put(`/api/users/${user.id}/password`, { password }),
    onSaved,
  })
  return (
    <Form form={given}>
      <div className="grid gap-2">
        <DialogTitle>{TEXTS.title(user.name)}</DialogTitle>
        <DialogDescription>{TEXTS.help}</DialogDescription>
      </div>
      <Pair>
        <PasswordFields label={es.users.temporaryPassword} field={given.field} />
      </Pair>
      <FormProblem problem={given.problem} failed={TEXTS.failed} />
      <DialogButtons texts={TEXTS} isSaving={given.isSaving} onCancel={onCancel} />
    </Form>
  )
}
