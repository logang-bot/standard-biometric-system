import type { FormEvent } from 'react'
import { useFields, type Problems } from './useFields'
import { useSave } from './useSave'

interface FormRules<Values> {
  first: Values
  /** What is wrong before sending anything. */
  check: (values: Values) => Problems<Values>
  send: (values: Values) => Promise<unknown>
  onSaved?: () => void
  /** What a code of the server says about the fields. Without this, it is
   *  about the whole form. */
  explain?: (problem: string) => Problems<Values>
}

export interface FormField {
  value: string
  problem: string | undefined
  onWrite: (text: string) => void
}

/** The fields of a form, and what is wrong with each one. What was written
 *  stays until it is saved. */
export function useForm<Values extends Record<string, string>>(rules: FormRules<Values>) {
  const fields = useFields(rules.first)
  const { isSaving, problem, setProblem, save } = useSave({
    onSaved: rules.onSaved,
    onProblem: (code) => (showIn(fields, rules.explain?.(code)) ? undefined : code),
  })
  const field = (name: keyof Values) => fieldIn(fields, name, () => setProblem(undefined))
  const submit = sendIfRight(rules, fields, save)
  return { field, submit, wrongCount: count(fields.wrong), isSaving, problem }
}

type Fields<Values extends Record<string, string>> = ReturnType<typeof useFields<Values>>

/** Returns whether there is anything to show. */
function showIn<Values extends Record<string, string>>(fields: Fields<Values>, found: Problems<Values> = {}): boolean {
  fields.setWrong(found)
  return count(found) > 0
}

const count = (problems: object) => Object.values(problems).filter(Boolean).length

function fieldIn<Values extends Record<string, string>>(
  { values, wrong, write }: Fields<Values>,
  name: keyof Values,
  onWritten: () => void,
): FormField {
  const onWrite = (text: string) => {
    write(name, text)
    onWritten()
  }
  return { value: values[name] ?? '', problem: wrong[name], onWrite }
}

function sendIfRight<Values extends Record<string, string>>(
  rules: FormRules<Values>,
  fields: Fields<Values>,
  save: (send: () => Promise<unknown>) => Promise<void>,
) {
  return (event: FormEvent) => {
    event.preventDefault()
    if (!showIn(fields, rules.check(fields.values))) void save(() => rules.send(fields.values))
  }
}
