import { useRef, useState } from 'react'
import { useForm, type FormField } from '@/components/forms/useForm'
import { MUST_WAIT } from '@/components/forms/useSave'
import { useConnection } from '@/components/useConnection'
import { missing } from '@/lib/checks'
import type { Opened } from '@/lib/SessionFeed'
import { es } from '@/strings/es'

const { problems } = es.access
const EMPTY = { username: '', password: '' }

type Values = typeof EMPTY

/** An empty one would count as a wrong attempt. */
const check = ({ username, password }: Values) => ({
  username: missing(username, problems.usernameMissing),
  password: password ? undefined : problems.passwordMissing,
})

/** Any other problem says nothing about the password. */
const REFUSED = ['wrong_credentials', MUST_WAIT]

const clears = (code: string) => (REFUSED.includes(code) ? 'password' : undefined)

/** What was written in the login, and the wait of that username. It outlives
 *  the form, which goes away while someone looks at the recovery. */
export function useLogin() {
  const { api, session } = useConnection()
  const { passwordField, hasTried, goToPassword } = useNextTry()
  const send = (values: Values) => api.post<Opened>('/api/session', values).then(session.opened)
  const { field, stopWaiting, ...form } = useForm({ first: EMPTY, check, send, clears, explain: goToPassword })
  const username = letSomeoneElseIn(field('username'), stopWaiting)
  return { ...form, hasTried, passwordField, username, password: field('password') }
}

export type Login = ReturnType<typeof useLogin>

function useNextTry() {
  const passwordField = useRef<HTMLInputElement>(null)
  const [hasTried, setTried] = useState(false)
  const goToPassword = () => {
    setTried(true)
    passwordField.current?.focus()
    return {}
  }
  return { passwordField, hasTried, goToPassword }
}

function letSomeoneElseIn(username: FormField, stopWaiting: () => void): FormField {
  const onWrite = (text: string) => {
    username.onWrite(text)
    stopWaiting()
  }
  return { ...username, onWrite }
}
