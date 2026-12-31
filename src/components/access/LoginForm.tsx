import { useRef, useState, type FormEvent } from 'react'
import { Field } from '@/components/forms/Field'
import { MUST_WAIT, WAIT_MS } from '@/components/forms/FormProblem'
import { SubmitButton } from '@/components/forms/SubmitButton'
import { useSave } from '@/components/forms/useSave'
import { Message } from '@/components/Message'
import { Link } from '@/components/ui/link'
import { useConnection } from '@/components/useConnection'
import { useServerProblem } from '@/components/useServerProblem'
import { useSession } from '@/components/useSession'
import { ApiError, errorText } from '@/lib/api'
import type { Opened } from '@/lib/SessionFeed'
import { useForAWhile } from '@/lib/useForAWhile'
import { es } from '@/strings/es'
import { AccessCard } from './AccessCard'

const TEXTS = es.access.login
const { fields } = es.access

/** A refused login keeps the username and clears the password. */
export function LoginForm({ onForgot }: { onForgot: () => void }) {
  const { api } = useConnection()
  const { farewell, feed } = useSession()
  const serverProblem = useServerProblem()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const passwordField = useRef<HTMLInputElement>(null)
  const waiting = useForAWhile(WAIT_MS)
  const { isSaving, problem, setProblem, save } = useSave({ onProblem: startAgain })

  function startAgain(code: string) {
    if (code === MUST_WAIT) waiting.start()
    setPassword('')
    passwordField.current?.focus()
    return code
  }

  function writeUsername(text: string) {
    setUsername(text)
    waiting.stop()
  }

  function writePassword(text: string) {
    setPassword(text)
    setProblem(undefined)
  }

  function logIn(event: FormEvent) {
    event.preventDefault()
    const cannot = waiting.isTrue || serverProblem
    if (!cannot) void save(() => api.post<Opened>('/api/session', { username, password }).then(feed.opened))
  }

  return (
    <AccessCard title={TEXTS.title}>
      <form noValidate onSubmit={logIn} className="contents">
        {farewell && !problem && <Message tone="plain">{TEXTS.farewells[farewell]}</Message>}
        <Field autoFocus label={fields.username} spellCheck={false} value={username} onWrite={writeUsername} />
        <Field ref={passwordField} type="password" label={fields.password} value={password} onWrite={writePassword} />
        <LoginProblem code={problem} isWaiting={waiting.isTrue} />
        <SubmitButton texts={TEXTS} isSaving={isSaving} disabled={waiting.isTrue || Boolean(serverProblem)} />
      </form>
      <Link onClick={onForgot}>{TEXTS.forgot}</Link>
    </AccessCard>
  )
}

/** What is wrong with the server goes first, because until it is solved
 *  nothing else can be done. */
function LoginProblem({ code, isWaiting }: { code: string | undefined; isWaiting: boolean }) {
  const serverProblem = useServerProblem()
  if (serverProblem) return <Message tone={serverProblem.tone}>{serverProblem.help}</Message>
  if (isWaiting) return <Message tone="waiting">{es.errors.too_many_attempts}</Message>
  if (!code || code === MUST_WAIT) return null
  return <Message tone="failed">{errorText(new ApiError(code, 0))}</Message>
}
