import { DialogButtons } from '@/components/forms/DialogButtons'
import { Field } from '@/components/forms/Field'
import { Form } from '@/components/forms/Form'
import { FormProblem } from '@/components/forms/FormProblem'
import { useForm } from '@/components/forms/useForm'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useConnection } from '@/components/useConnection'
import { es } from '@/strings/es'

const TEXTS = es.settings.code

/** The new code takes the whole window, so nothing is left to close here. */
export function AnotherCodeDialog({ onCancel }: { onCancel: () => void }) {
  const { api, session } = useConnection()
  const confirmation = useForm({
    first: { password: '' },
    check: ({ password }) => ({ password: password ? undefined : es.access.problems.currentMissing }),
    send: ({ password }) =>
      api
        .post<{ recoveryCode: string }>('/api/recovery-code', { currentPassword: password })
        .then(({ recoveryCode }) => session.showCode(recoveryCode, true)),
    explain: (code) => (code === 'wrong_password' ? { password: es.errors.wrong_password } : {}),
  })
  return (
    <Form form={confirmation}>
      <div className="grid gap-3">
        <DialogTitle>{TEXTS.question}</DialogTitle>
        <DialogDescription>{TEXTS.consequence}</DialogDescription>
      </div>
      <Field type="password" label={TEXTS.password} {...confirmation.field('password')} />
      <FormProblem problem={confirmation.problem} failed={TEXTS.failed} />
      <DialogButtons
        texts={{ confirm: TEXTS.action, saving: TEXTS.saving }}
        isSaving={confirmation.isSaving}
        disabled={confirmation.isWaiting}
        onCancel={onCancel}
      />
    </Form>
  )
}
