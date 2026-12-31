import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'

export interface SubmitTexts {
  confirm: string
  saving: string
}

interface SubmitButtonProps {
  texts: SubmitTexts
  isSaving: boolean
  look?: 'primary' | 'destructive'
  disabled?: boolean
}

/** Sends the form that it is in. */
export function SubmitButton({ texts, isSaving, look = 'primary', disabled = false }: SubmitButtonProps) {
  return (
    <Button type="submit" variant={look} disabled={isSaving || disabled}>
      {isSaving && <LoaderCircle aria-hidden className="animate-spin" />}
      {isSaving ? texts.saving : texts.confirm}
    </Button>
  )
}
