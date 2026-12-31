import { useEffect, useRef, type FormEvent, type ReactNode } from 'react'

interface FormProps {
  form: { submit: (event: FormEvent) => void; wrongCount: number }
  children: ReactNode
}

/** Takes the focus to the first field with a problem when new ones appear, and
 *  not while they are being corrected. */
export function Form({ form: { submit, wrongCount }, children }: FormProps) {
  const form = useRef<HTMLFormElement>(null)
  const before = useRef(0)
  useEffect(() => {
    if (wrongCount > before.current) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    before.current = wrongCount
  }, [wrongCount])
  return (
    <form ref={form} noValidate onSubmit={submit} className="contents">
      {children}
    </form>
  )
}
