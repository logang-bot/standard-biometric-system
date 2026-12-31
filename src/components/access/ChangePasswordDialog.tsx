import { DialogButtons } from '@/components/forms/DialogButtons'
import { Field } from '@/components/forms/Field'
import { Form } from '@/components/forms/Form'
import { FormProblem } from '@/components/forms/FormProblem'
import { PasswordFields } from '@/components/forms/PasswordFields'
import type { Problems } from '@/components/forms/useFields'
import { useForm } from '@/components/forms/useForm'
import { DialogTitle } from '@/components/ui/dialog'
import { useConnection } from '@/components/useConnection'
import { passwordProblems } from '@/lib/checks'
import type { User } from '@/lib/users'
import { es } from '@/strings/es'

const TEXTS = es.access.change
const { fields, problems } = es.access
const EMPTY = { current: '', password: '', repeated: '' }

type Values = typeof EMPTY

const check = ({ current, ...passwords }: Values) => ({
  current: current ? undefined : problems.currentMissing,
  ...passwordProblems(passwords),
})

const FIELD_PROBLEMS: Record<string, Problems<Values> | undefined> = {
  wrong_password: { current: es.errors.wrong_password },
  same_password: { password: es.errors.same_password },
}

/** It is told that it was saved even if it was closed meanwhile: the password
 *  that they know no longer works. */
export function ChangePasswordDialog({ onCancel, onSaved }: { onCancel: () => void; onSaved: () => void }) {
  const { api, session } = useConnection()
  const change = useForm({
    first: EMPTY,
    check,
    send: ({ current, password }) =>
      api
        .put<User>('/api/session/password', { currentPassword: current, newPassword: password })
        .then(session.changed)
        .then(onSaved),
    explain: (code) => FIELD_PROBLEMS[code] ?? {},
  })
  return (
    <Form form={change}>
      <DialogTitle>{TEXTS.title}</DialogTitle>
      <div className="flex flex-col gap-4">
        <Field type="password" label={fields.currentPassword} {...change.field('current')} />
        <PasswordFields label={fields.newPassword} field={change.field} />
      </div>
      <FormProblem problem={change.problem} failed={TEXTS.failed} />
      <DialogButtons
        texts={{ confirm: TEXTS.title, saving: TEXTS.saving }}
        isSaving={change.isSaving}
        disabled={change.isWaiting}
        onCancel={onCancel}
      />
    </Form>
  )
}
