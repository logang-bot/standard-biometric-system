import { CircleCheck } from 'lucide-react'

export const NOTICE_MS = 3500

/** Says that something worked when the place where it was asked for has
 *  already closed. */
export function Notice({ children }: { children: string }) {
  return (
    <p
      role="status"
      className="dropping fixed right-6 bottom-6 z-60 flex items-center gap-2 rounded-md bg-menu px-4 py-3 font-semibold text-menu-open-foreground shadow-lg"
    >
      <CircleCheck aria-hidden className="size-5 shrink-0" />
      {children}
    </p>
  )
}
