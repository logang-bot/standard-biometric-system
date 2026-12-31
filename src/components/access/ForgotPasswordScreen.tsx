import { Field } from '@/components/forms/Field'
import { Form } from '@/components/forms/Form'
import { FormProblem, MUST_WAIT, WAIT_MS } from '@/components/forms/FormProblem'
import { Pair } from '@/components/forms/Pair'
import { PasswordFields } from '@/components/forms/PasswordFields'
import { SubmitButton } from '@/components/forms/SubmitButton'
import type { Problems } from '@/components/forms/useFields'
import { useForm } from '@/components/forms/useForm'
import { Message } from '@/components/Message'
import { Link } from '@/components/ui/link'
import { useConnection } from '@/components/useConnection'
import { useServerProblem } from '@/components/useServerProblem'
import { missing, passwordProblems, usernameProblem } from '@/lib/checks'
import type { Opened } from '@/lib/SessionFeed'
import { useForAWhile } from '@/lib/useForAWhile'
import { es } from '@/strings/es'
import { AccessCard } from './AccessCard'

const TEXTS = es.access.forgot
const { fields, problems } = es.access
const EMPTY = { code: '', username: '', password: '', repeated: '' }

type Values = typeof EMPTY

const check = ({ code, username, ...passwords }: Values) => ({
  code: missing(code, problems.codeMissing),
  username: usernameProblem(username),
  ...passwordProblems(passwords),
})

const FIELD_PROBLEMS: Record<string, Problems<Values> | undefined> = {
  wrong_recovery_code: { code: es.errors.wrong_recovery_code },
  not_an_admin: { username: es.errors.not_an_admin },
}

/** An admin gets back in with the recovery code. Anyone else asks an admin,
 *  and that is the first thing it says. */
export function ForgotPasswordScreen({ onBack }: { onBack: () => void }) {
  const { api, session } = useConnection()
  const serverProblem = useServerProblem()
  const { isTrue: isWaiting, start: wait } = useForAWhile(WAIT_MS)
  const recovery = useForm({
    first: EMPTY,
    check,
    send: ({ code, username, password }) =>
      api.post<Opened>('/api/recovery', { code, username, newPassword: password }).then(session.opened),
    explain: (code) => {
      if (code === MUST_WAIT) wait()
      return FIELD_PROBLEMS[code] ?? {}
    },
  })
  return (
    <AccessCard isWide title={TEXTS.title}>
      <Message tone="plain">{TEXTS.forOthers}</Message>
      <p>{TEXTS.forAdmins}</p>
      <Form form={recovery}>
        <Field autoFocus label={fields.code} placeholder={fields.codeExample} spellCheck={false} {...recovery.field('code')} />
        <Field label={fields.username} spellCheck={false} {...recovery.field('username')} />
        <Pair>
          <PasswordFields label={fields.newPassword} field={recovery.field} />
        </Pair>
        {serverProblem ? (
          <Message tone={serverProblem.tone}>{serverProblem.help}</Message>
        ) : (
          <FormProblem problem={isWaiting ? MUST_WAIT : recovery.problem} failed={TEXTS.failed} />
        )}
        <SubmitButton texts={TEXTS} isSaving={recovery.isSaving} disabled={isWaiting || Boolean(serverProblem)} />
      </Form>
      <Link onClick={onBack}>{TEXTS.back}</Link>
    </AccessCard>
  )
}
