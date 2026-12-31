import { Button } from '@/components/ui/button'
import { DialogFooter } from '@/components/ui/dialog'
import { es } from '@/strings/es'
import { SubmitButton, type SubmitTexts } from './SubmitButton'

interface DialogButtonsProps {
  texts: SubmitTexts
  isSaving: boolean
  look?: 'primary' | 'destructive'
  /** The main one can't be used for now. */
  disabled?: boolean
  onCancel: () => void
}

/** The main one sends the form that they are in. */
export function DialogButtons({ onCancel, ...submit }: DialogButtonsProps) {
  return (
    <DialogFooter>
      <Button onClick={onCancel}>{es.cancel}</Button>
      <SubmitButton {...submit} />
    </DialogFooter>
  )
}
