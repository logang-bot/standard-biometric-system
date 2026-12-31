import { Field } from '@/components/forms/Field'
import { Form } from '@/components/forms/Form'
import { FormProblem } from '@/components/forms/FormProblem'
import { SubmitButton } from '@/components/forms/SubmitButton'
import { Message } from '@/components/Message'
import { Link } from '@/components/ui/link'
import { useServerProblem } from '@/components/useServerProblem'
import { useSession } from '@/components/useSession'
import { ApiError, errorText } from '@/lib/api'
import { es } from '@/strings/es'
import { AccessCard } from './AccessCard'
import { ServerProblemMessage } from './ServerProblemMessage'
import type { Login } from './useLogin'

const TEXTS = es.access.login
const { fields } = es.access

/** A refused login keeps the username and clears the password. */
export function LoginForm({ login, onForgot }: { login: Login; onForgot: () => void }) {
  const { farewell } = useSession()
  const serverProblem = useServerProblem()
  const { username, password, passwordField, problem, isSaving, isWaiting, hasTried } = login
  return (
    <AccessCard title={TEXTS.title}>
      <Form form={login}>
        {farewell && !hasTried && <Message tone="plain">{TEXTS.farewells[farewell]}</Message>}
        <Field autoFocus label={fields.username} spellCheck={false} {...username} />
        <Field ref={passwordField} type="password" label={fields.password} {...password} />
        {serverProblem ? (
          <ServerProblemMessage problem={serverProblem} />
        ) : (
          <FormProblem problem={problem} failed={errorText(new ApiError(problem ?? '', 0))} />
        )}
        <SubmitButton texts={TEXTS} isSaving={isSaving} disabled={isWaiting || Boolean(serverProblem)} />
      </Form>
      <Link onClick={onForgot}>{TEXTS.forgot}</Link>
    </AccessCard>
  )
}
