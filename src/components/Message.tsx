import { CircleAlert, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

interface MessageProps {
  /** `waiting` solves itself or can wait, and `failed` needs someone to act. */
  tone: 'waiting' | 'failed'
  title?: string
  children?: ReactNode
  action?: ReactNode
}

const LOOKS = {
  waiting: { icon: TriangleAlert, box: 'bg-warning-soft text-warning-text', iconColor: 'text-warning-text' },
  failed: { icon: CircleAlert, box: 'border-destructive bg-card', iconColor: 'text-destructive' },
}

export function Message({ tone, title, children, action }: MessageProps) {
  const { icon: Icon, box, iconColor } = LOOKS[tone]
  return (
    <div role={tone === 'failed' ? 'alert' : 'status'} className={`flex items-start gap-3 rounded-md border p-4 ${box}`}>
      <Icon aria-hidden className={`size-6 shrink-0 ${iconColor}`} />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <p className="measure">{children}</p>}
      </div>
      {action && <div className="ml-auto self-center">{action}</div>}
    </div>
  )
}
