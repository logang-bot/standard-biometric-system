import { useState } from 'react'
import { Field } from '@/components/forms/Field'
import { Form } from '@/components/forms/Form'
import { FormProblem } from '@/components/forms/FormProblem'
import { Pair } from '@/components/forms/Pair'
import { PasswordFields } from '@/components/forms/PasswordFields'
import { SubmitButton } from '@/components/forms/SubmitButton'
import { useForm } from '@/components/forms/useForm'
import { useConnection } from '@/components/useConnection'
import { useServerProblem } from '@/components/useServerProblem'
import { missing, passwordProblems, usernameProblem } from '@/lib/checks'
import type { Opened } from '@/lib/SessionFeed'
import { es } from '@/strings/es'
import { AccessCard } from './AccessCard'
import { ServerProblemMessage } from './ServerProblemMessage'

const TEXTS = es.access.setup
const { fields, problems } = es.access
const EMPTY = { company: '', name: '', username: '', password: '', repeated: '' }

type Values = typeof EMPTY

const check = ({ company, name, username, ...passwords }: Values) => ({
  company: missing(company, problems.companyMissing),
  name: missing(name, problems.ownNameMissing),
  username: usernameProblem(username),
  ...passwordProblems(passwords),
})

/** The first admin. If the database stops meanwhile the form isn't shown, but
 *  what was written stays, and so does the field where it was being written.
 *  Otherwise the rest of a password could end in the first one. */
export function SetupScreen() {
  const { api, session } = useConnection()
  const problem = useServerProblem()
  const [current, setCurrent] = useState<keyof Values>('company')
  const setup = useForm({
    first: EMPTY,
    check,
    send: ({ company, name, username, password }) =>
      api.post<Opened>('/api/setup', { companyName: company, name, username, password }).then(session.opened),
    explain: (code) => {
      if (code === 'setup_done') session.setupWasDone()
      return code === 'username_taken' ? { username: es.errors.username_taken } : {}
    },
  })
  const field = (name: keyof Values) => ({
    ...setup.field(name),
    autoFocus: name === current,
    onFocus: () => setCurrent(name),
  })
  if (problem) {
    return (
      <AccessCard isWide title={TEXTS.title} help={TEXTS.helpWithoutConnection}>
        <ServerProblemMessage problem={problem} />
      </AccessCard>
    )
  }
  return (
    <AccessCard isWide title={TEXTS.title} help={TEXTS.help}>
      <Form form={setup}>
        <Field label={fields.company} maxLength={100} {...field('company')} />
        <Field label={fields.name} maxLength={60} {...field('name')} />
        <Field label={fields.username} maxLength={30} spellCheck={false} {...field('username')} />
        <Pair>
          <PasswordFields label={fields.password} field={field} />
        </Pair>
        <FormProblem problem={setup.problem} failed={TEXTS.failed} />
        <SubmitButton texts={TEXTS} isSaving={setup.isSaving} />
      </Form>
    </AccessCard>
  )
}
