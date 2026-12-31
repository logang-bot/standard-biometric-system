import type { ReactNode } from 'react'

const LOOKS = {
  usual: 'bg-muted text-foreground',
  waiting: 'bg-warning-soft text-warning-text',
  new: 'bg-card text-accent-foreground',
  you: 'bg-accent text-accent-foreground',
}

/** One word about a record. */
export function Tag({ look = 'usual', children }: { look?: keyof typeof LOOKS; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-sm font-semibold whitespace-nowrap [&_svg]:size-4 ${LOOKS[look]}`}
    >
      {children}
    </span>
  )
}
