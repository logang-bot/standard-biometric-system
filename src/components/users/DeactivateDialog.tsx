import type { FormEvent } from 'react'
import { DialogButtons } from '@/components/forms/DialogButtons'
import { FormProblem } from '@/components/forms/FormProblem'
import { useSave } from '@/components/forms/useSave'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useConnection } from '@/components/useConnection'
import type { User } from '@/lib/users'
import { es } from '@/strings/es'
import type { UserDialogProps } from './NewUserDialog'

const TEXTS = es.users.deactivate

export function DeactivateDialog({ user, onCancel, onSaved }: UserDialogProps & { user: User }) {
  const { api } = useConnection()
  const { isSaving, problem, save } = useSave({ onSaved })

  function deactivate(event: FormEvent) {
    event.preventDefault()
    void save(() => api.patch(`/api/users/${user.id}`, { active: false }))
  }

  return (
    <form onSubmit={deactivate} className="contents">
      <div className="grid gap-3">
        <DialogTitle>{TEXTS.title(user.name)}</DialogTitle>
        <DialogDescription>{TEXTS.help}</DialogDescription>
      </div>
      <FormProblem problem={problem} failed={problem === 'last_admin' ? TEXTS.lastAdmin : TEXTS.failed} />
      <DialogButtons texts={TEXTS} look="destructive" isSaving={isSaving} onCancel={onCancel} />
    </form>
  )
}
