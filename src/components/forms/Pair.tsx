import type { ReactNode } from 'react'

/** Two short fields that belong together, side by side. */
export function Pair({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 items-start gap-4">{children}</div>
}
