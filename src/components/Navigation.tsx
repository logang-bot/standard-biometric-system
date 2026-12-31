import { canOpen, type SectionName } from '@/lib/sections'
import { countPending } from '@/lib/terminals'
import { es } from '@/strings/es'
import { SECTIONS } from './sections'
import { useAppData } from './useAppData'
import { useUser } from './useSession'

const { withPending } = es.sections

const MARK_POSITIONS: Record<SectionName, string> = {
  punches: 'top-4',
  terminals: 'top-15',
  users: 'top-26',
  history: 'top-37',
  settings: 'top-48',
  system: 'top-[calc(100%-3.5rem)]',
}

interface NavigationProps {
  open: SectionName
  onOpen: (section: SectionName) => void
}

export function Navigation({ open, onOpen }: NavigationProps) {
  const { terminals } = useAppData()
  const { role } = useUser()
  const pending = role === 'admin' ? countPending(terminals) : 0
  return (
    <nav
      aria-label={es.sections.label}
      className="relative flex w-60 shrink-0 flex-col gap-1 bg-menu p-4 @max-[900px]/window:w-18"
    >
      <span
        aria-hidden
        className={`absolute inset-x-4 h-10 rounded-md bg-menu-open transition-[top] duration-350 ease-spring before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-menu-mark ${MARK_POSITIONS[open]}`}
      />
      {SECTIONS.filter(({ name }) => canOpen(role, name)).map(({ name, icon: Icon }) => (
        <button
          key={name}
          type="button"
          title={es.sections[name]}
          aria-label={name === 'terminals' && pending > 0 ? withPending(es.sections[name], pending) : undefined}
          aria-current={name === open ? 'page' : undefined}
          onClick={() => onOpen(name)}
          className="relative flex h-10 shrink-0 cursor-pointer items-center gap-3 rounded-md px-3 font-semibold whitespace-nowrap text-menu-foreground transition-colors duration-200 last:mt-auto not-aria-[current=page]:hover:bg-menu-hover focus-visible:outline-menu-mark aria-[current=page]:text-menu-open-foreground @max-[900px]/window:justify-center @max-[900px]/window:px-0"
        >
          <Icon aria-hidden className="size-5 shrink-0" />
          <span className="@max-[900px]/window:sr-only">{es.sections[name]}</span>
          {name === 'terminals' && pending > 0 && <PendingCount count={pending} />}
        </button>
      ))}
    </nav>
  )
}

function PendingCount({ count }: { count: number }) {
  return (
    <span className="ml-auto min-w-6 rounded-full bg-warning-soft px-2 py-0.5 text-center text-sm text-warning-text @max-[900px]/window:absolute @max-[900px]/window:-top-1 @max-[900px]/window:-right-1 @max-[900px]/window:scale-75">
      {count}
    </span>
  )
}
