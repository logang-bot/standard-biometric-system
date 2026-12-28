import type { Tone } from '@/lib/systemStatus'

const TEXT_COLORS: Record<Tone, string> = {
  working: 'text-success-text',
  waiting: 'text-warning-text',
  failed: 'text-destructive-text',
  unknown: 'text-muted-foreground',
}

const DOT_COLORS: Record<Tone, string> = {
  working: 'bg-success',
  waiting: 'bg-warning',
  failed: 'bg-destructive',
  unknown: 'bg-input',
}

/** A state, written and with a dot of its colour. */
export function StateText({ tone, children }: { tone: Tone; children: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold transition-colors ${TEXT_COLORS[tone]}`}>
      <span aria-hidden className={`size-2 shrink-0 rounded-full transition-colors ${DOT_COLORS[tone]}`} />
      {children}
    </span>
  )
}
