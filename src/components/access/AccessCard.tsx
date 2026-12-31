import type { ReactNode } from 'react'
import { Header } from '@/components/Header'
import { Card } from '@/components/ui/card'

interface AccessCardProps {
  title?: string
  help?: string
  isWide?: boolean
  children: ReactNode
}

/** What comes before the application: one card under the header, without a
 *  menu. Only the narrow one has room for more space around its fields. */
export function AccessCard({ title, help, isWide = false, children }: AccessCardProps) {
  return (
    <div className="@container/window flex h-screen flex-col">
      <Header />
      <main className="grid min-h-0 flex-1 overflow-y-auto px-6 py-4">
        <Card
          key={title}
          className={`view m-auto max-w-full gap-4 p-6 shadow-md [&_[data-slot=button]]:w-full ${isWide ? 'w-150' : 'w-110 [&_[type=submit]]:mt-2'}`}
        >
          {title && (
            <div className={`grid gap-2 ${isWide ? '' : 'mb-2'}`}>
              <h2 className="text-3xl font-bold tracking-[-0.02em]">{title}</h2>
              {help && <p className="text-muted-foreground">{help}</p>}
            </div>
          )}
          {children}
        </Card>
      </main>
    </div>
  )
}
