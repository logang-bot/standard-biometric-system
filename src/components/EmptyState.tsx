import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from './ui/card'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  children?: ReactNode
  action?: ReactNode
}

export function EmptyState({ icon: Icon, title, children, action }: EmptyStateProps) {
  return (
    <Card className="items-center gap-2 px-6 py-12 text-center">
      <Icon aria-hidden className="mb-2 size-8 text-muted-foreground" />
      <h3 className="text-lg font-bold">{title}</h3>
      {children && <p className="measure">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </Card>
  )
}
