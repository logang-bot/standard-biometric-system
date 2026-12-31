import { DialogButtons } from '@/components/forms/DialogButtons'
import { Form } from '@/components/forms/Form'
import { FormProblem } from '@/components/forms/FormProblem'
import type { Problems } from '@/components/forms/useFields'
import { useForm } from '@/components/forms/useForm'
import { DialogTitle } from '@/components/ui/dialog'
import { useConnection } from '@/components/useConnection'
import type { User } from '@/lib/users'
import { es } from '@/strings/es'
import type { UserDialogProps } from './NewUserDialog'
import { checkUser, UserFields, type UserValues } from './UserFields'

const TEXTS = es.users.edit

const FIELD_PROBLEMS: Record<string, Problems<UserValues> | undefined> = {
  username_taken: { username: es.errors.username_taken },
  last_admin: { role: TEXTS.lastAdmin },
}

export function EditUserDialog({ user, onCancel, onSaved }: UserDialogProps & { user: User }) {
  const { api } = useConnection()
  const first: UserValues = { name: user.name, username: user.username, role: user.role }
  const edited = useForm({
    first,
    check: checkUser,
    send: ({ name, username, role }) => api.patch(`/api/users/${user.id}`, { name, username, role }),
    onSaved,
    explain: (code) => FIELD_PROBLEMS[code] ?? {},
  })
  return (
    <Form form={edited}>
      <DialogTitle>{TEXTS.title}</DialogTitle>
      <UserFields field={edited.field} />
      <FormProblem problem={edited.problem} failed={TEXTS.failed} />
      <DialogButtons texts={TEXTS} isSaving={edited.isSaving} onCancel={onCancel} />
    </Form>
  )
}
