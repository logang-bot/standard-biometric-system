import { Form } from '@/components/forms/Form'
import { FormProblem } from '@/components/forms/FormProblem'
import { PasswordFields, type PasswordValues } from '@/components/forms/PasswordFields'
import { SubmitButton } from '@/components/forms/SubmitButton'
import { useForm } from '@/components/forms/useForm'
import { Button } from '@/components/ui/button'
import { useConnection } from '@/components/useConnection'
import { useSession } from '@/components/useSession'
import { passwordProblems } from '@/lib/checks'
import type { User } from '@/lib/users'
import { es } from '@/strings/es'
import { AccessCard } from './AccessCard'

const TEXTS = es.access.choose
const EMPTY: PasswordValues = { password: '', repeated: '' }

/** Replaces the temporary password that an admin gave. */
export function ChoosePasswordScreen() {
  const { api, session } = useConnection()
  const { logOut } = useSession()
  const choice = useForm({
    first: EMPTY,
    check: passwordProblems,
    send: ({ password }) => api.put<User>('/api/session/password', { newPassword: password }).then(session.changed),
    explain: (code) => (code === 'same_password' ? { password: es.access.problems.sameAsTemporary } : {}),
  })
  return (
    <AccessCard title={TEXTS.title} help={TEXTS.help}>
      <Form form={choice}>
        <PasswordFields autoFocus label={es.access.fields.newPassword} field={choice.field} />
        <FormProblem problem={choice.problem} failed={TEXTS.failed} />
        <SubmitButton texts={TEXTS} isSaving={choice.isSaving} />
      </Form>
      <Button variant="plain" onClick={logOut}>
        {es.access.logOut}
      </Button>
    </AccessCard>
  )
}
