import { useEffect, useRef, type FormEvent, type ReactNode } from 'react'

interface FormProps {
  form: { submit: (event: FormEvent) => void; refusals: number }
  children: ReactNode
}

/** Takes the focus to the first field with a problem each time that it is sent
 *  with one, and not while they are being corrected. */
export function Form({ form: { submit, refusals }, children }: FormProps) {
  const form = useRef<HTMLFormElement>(null)
  const before = useRef(refusals)
  useEffect(() => {
    if (refusals > before.current) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    before.current = refusals
  }, [refusals])
  return (
    <form ref={form} noValidate onSubmit={submit} className="contents">
      {children}
    </form>
  )
}
