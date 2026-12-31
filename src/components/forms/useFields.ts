import { useState } from 'react'

export type Problems<Values> = { [Name in keyof Values]?: string }

/** What has been written in each field, and what is wrong with it. */
export function useFields<Values extends Record<string, string>>(first: Values) {
  const [values, setValues] = useState(first)
  const [wrong, setWrong] = useState<Problems<Values>>({})
  const write = (name: keyof Values, value: string) => {
    setValues((before) => ({ ...before, [name]: value }))
    setWrong((before) => ({ ...before, [name]: undefined }))
  }
  return { values, wrong, setWrong, write }
}
