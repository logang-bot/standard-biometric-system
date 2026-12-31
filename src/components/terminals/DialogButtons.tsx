import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DialogFooter } from '@/components/ui/dialog'
import { es } from '@/strings/es'

interface DialogButtonsProps {
  look: 'primary' | 'destructive'
  confirm: string
  saving: string
  isSaving: boolean
  onCancel: () => void
}

/** The main one sends the form that they are in. */
export function DialogButtons({ look, confirm, saving, isSaving, onCancel }: DialogButtonsProps) {
  return (
    <DialogFooter>
      <Button onClick={onCancel}>{es.terminals.cancel}</Button>
      <Button type="submit" variant={look} disabled={isSaving}>
        {isSaving && <LoaderCircle aria-hidden className="animate-spin" />}
        {isSaving ? saving : confirm}
      </Button>
    </DialogFooter>
  )
}
