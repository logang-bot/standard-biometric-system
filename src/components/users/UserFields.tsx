import { Field } from '@/components/forms/Field'
import { Pair } from '@/components/forms/Pair'
import type { FormField } from '@/components/forms/useForm'
import { missing, usernameProblem } from '@/lib/checks'
import { es } from '@/strings/es'
import { RoleChoice } from './RoleChoice'

const { fields } = es.access
const { problems } = es.users

export interface UserValues extends Record<string, string> {
  name: string
  username: string
  role: string
}

export const checkUser = ({ name, username, role }: UserValues) => ({
  name: missing(name, problems.nameMissing),
  username: usernameProblem(username),
  role: missing(role, problems.roleMissing),
})

/** Who the user is and what they can do. The same when creating and when
 *  editing one. */
export function UserFields({ field }: { field: (name: 'name' | 'username' | 'role') => FormField }) {
  return (
    <>
      <Pair>
        <Field label={fields.name} maxLength={60} {...field('name')} />
        <Field label={fields.username} maxLength={30} spellCheck={false} {...field('username')} />
      </Pair>
      <RoleChoice {...field('role')} />
    </>
  )
}
