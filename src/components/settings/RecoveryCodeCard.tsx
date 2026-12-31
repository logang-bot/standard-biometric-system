import { useRef } from 'react'
import { useQuestion } from '@/components/forms/useQuestion'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { es } from '@/strings/es'
import { AnotherCodeDialog } from './AnotherCodeDialog'

const TEXTS = es.settings.code

export function RecoveryCodeCard() {
  const title = useRef<HTMLHeadingElement>(null)
  const { isOpen, ask, close, giveFocusBack } = useQuestion<true>(title)
  return (
    <Card className="gap-4 p-6">
      <h3 ref={title} tabIndex={-1} className="text-lg font-bold">{TEXTS.title}</h3>
      <p className="measure">{TEXTS.help}</p>
      <div>
        <Button onClick={({ currentTarget }) => ask(true, currentTarget)}>{TEXTS.action}</Button>
      </div>
      <Dialog open={isOpen} onOpenChange={close}>
        <DialogContent onCloseAutoFocus={giveFocusBack}>
          <AnotherCodeDialog onCancel={close} />
        </DialogContent>
      </Dialog>
    </Card>
  )
}
