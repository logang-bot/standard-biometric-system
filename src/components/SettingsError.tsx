import { TriangleAlert } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import type { SettingsFailure } from '@/lib/backend'
import { es } from '@/strings/es'

/** Shown instead of the application when its settings can't be used. */
export function SettingsError({ file, problem }: SettingsFailure) {
  return (
    <main role="alert" className="mx-auto max-w-3xl px-6 py-12">
      <Card>
        <CardContent className="grid gap-4 leading-relaxed">
          <h1 className="flex items-center gap-3 text-2xl font-bold">
            <TriangleAlert aria-hidden className="size-6 text-destructive" />
            {es.settingsError.title}
          </h1>
          <p className="measure">{es.settingsError.problems[problem]}</p>
          <p>
            <span className="font-semibold">{es.settingsError.file}</span>
            <code className="mt-1 block rounded-sm bg-muted px-3 py-2 break-all select-text">{file}</code>
          </p>
          <p className="measure">{es.settingsError.solution}</p>
        </CardContent>
      </Card>
    </main>
  )
}
