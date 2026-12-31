import { DialogButtons } from '@/components/forms/DialogButtons'
import { Form } from '@/components/forms/Form'
import { FormProblem } from '@/components/forms/FormProblem'
import { Pair } from '@/components/forms/Pair'
import { PasswordFields, type PasswordValues } from '@/components/forms/PasswordFields'
import { useForm } from '@/components/forms/useForm'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useConnection } from '@/components/useConnection'
import { passwordProblems } from '@/lib/checks'
import { es } from '@/strings/es'
import { checkUser, UserFields, type UserValues } from './UserFields'

const TEXTS = es.users.create
const EMPTY: UserValues & PasswordValues = { name: '', username: '', role: '', password: '', repeated: '' }

export interface UserDialogProps {
  onCancel: () => void
  onSaved: () => void
}

export function NewUserDialog({ onCancel, onSaved }: UserDialogProps) {
  const { api } = useConnection()
  const user = useForm({
    first: EMPTY,
    check: (values) => ({ ...checkUser(values), ...passwordProblems(values) }),
    send: ({ name, username, role, password }) => api.post('/api/users', { name, username, role, password }),
    onSaved,
    explain: (code) => (code === 'username_taken' ? { username: es.errors.username_taken } : {}),
  })
  return (
    <Form form={user}>
      <div className="grid gap-2">
        <DialogTitle>{TEXTS.title}</DialogTitle>
        <DialogDescription className="text-muted-foreground">{TEXTS.help}</DialogDescription>
      </div>
      <UserFields field={user.field} />
      <Pair>
        <PasswordFields label={es.users.temporaryPassword} field={user.field} />
      </Pair>
      <FormProblem problem={user.problem} failed={TEXTS.failed} />
      <DialogButtons texts={TEXTS} isSaving={user.isSaving} onCancel={onCancel} />
    </Form>
  )
}
