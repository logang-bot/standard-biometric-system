import { useState, type FormEvent } from 'react'
import { useFields, type Problems } from './useFields'
import { useSave, type Problem } from './useSave'

interface FormRules<Values> {
  first: Values
  /** What is wrong before sending anything. */
  check: (values: Values) => Problems<Values>
  send: (values: Values) => Promise<unknown>
  onSaved?: () => void
  /** What a code of the server says about the fields. Without this, it is
   *  about the whole form. */
  explain?: (problem: string) => Problems<Values>
  /** The field that has to be written again after this problem, if any. */
  clears?: (problem: string) => keyof Values | undefined
}

export interface FormField {
  value: string
  problem: string | undefined
  onWrite: (text: string) => void
  autoFocus?: boolean
  onFocus?: () => void
}

/** The fields of a form, and what is wrong with each one. What was written
 *  stays until it is saved. */
export function useForm<Values extends Record<string, string>>(rules: FormRules<Values>) {
  const fields = useRefusedFields(rules.first)
  const { setProblem, save, ...state } = useSave({
    onSaved: rules.onSaved,
    onProblem: (code) => leftToSay(rules, fields, code),
  })
  const field = (name: keyof Values) => fieldIn(fields, name, () => setProblem(undefined))
  const submit = sendIfRight(rules, fields, save)
  return { ...state, field, submit, refusals: fields.refusals }
}

type Fields<Values extends Record<string, string>> = ReturnType<typeof useRefusedFields<Values>>

/** Counts how many times something was wrong when it was sent, because the
 *  second time can have the same problem as the first. */
function useRefusedFields<Values extends Record<string, string>>(first: Values) {
  const { setWrong, ...fields } = useFields(first)
  const [refusals, setRefusals] = useState(0)
  const refuseIfWrong = (found: Problems<Values> = {}): boolean => {
    const isWrong = Object.values(found).some(Boolean)
    setWrong(found)
    if (isWrong) setRefusals((before) => before + 1)
    return isWrong
  }
  return { ...fields, refusals, refuseIfWrong }
}

/** What isn't about a field is said about the whole form. */
function leftToSay<Values extends Record<string, string>>(
  { clears, explain }: FormRules<Values>,
  fields: Fields<Values>,
  code: string,
): Problem {
  const cleared = clears?.(code)
  if (cleared) fields.write(cleared, '')
  return fields.refuseIfWrong(explain?.(code)) ? undefined : code
}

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
    if (!fields.refuseIfWrong(rules.check(fields.values))) void save(() => rules.send(fields.values))
  }
}
