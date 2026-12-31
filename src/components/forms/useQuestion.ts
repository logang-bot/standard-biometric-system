import { useRef, useState, type RefObject } from 'react'

/** A dialog about something in a page: which one is open, and what it is
 *  about, which stays while it fades. */
export function useQuestion<About>(title: RefObject<HTMLElement | null>) {
  const [about, setAbout] = useState<About>()
  const [isOpen, setOpen] = useState(false)
  const { rememberOpener, giveFocusBack } = useFocusReturn(title)
  const ask = (next: About, button: HTMLElement) => {
    rememberOpener(button)
    setAbout(next)
    setOpen(true)
  }
  return { about, isOpen, ask, close: () => setOpen(false), giveFocusBack }
}

/** The focus returns to the button that opened the dialog or, if it is no
 *  longer there, to the title. */
function useFocusReturn(title: RefObject<HTMLElement | null>) {
  const opener = useRef<HTMLElement>(null)
  const rememberOpener = (button: HTMLElement) => {
    opener.current = button
  }
  const giveFocusBack = (event: Event) => {
    event.preventDefault()
    const target = opener.current?.isConnected ? opener.current : title.current
    target?.focus()
  }
  return { rememberOpener, giveFocusBack }
}
