import { UserPlus } from 'lucide-react'
import { useRef, useState } from 'react'
import { useQuestion } from '@/components/forms/useQuestion'
import { Loading } from '@/components/Loading'
import { Message } from '@/components/Message'
import { Page } from '@/components/Page'
import { RetryMessage } from '@/components/RetryMessage'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { useConnection } from '@/components/useConnection'
import type { User } from '@/lib/users'
import { useWhole } from '@/lib/useWhole'
import { es } from '@/strings/es'
import { DeactivateDialog } from './DeactivateDialog'
import { EditUserDialog } from './EditUserDialog'
import { NewUserDialog, type UserDialogProps } from './NewUserDialog'
import { TemporaryPasswordDialog } from './TemporaryPasswordDialog'
import type { UserAction } from './UserRow'
import { UserTable } from './UserTable'

type Question = { action: 'create' } | { action: Exclude<UserAction, 'reactivate'>; user: User }

const WITH_MANY_FIELDS = ['create', 'edit']

export function UsersSection() {
  const { api } = useConnection()
  const { loaded: users, hasFailed, reload } = useWhole<User[]>('/api/users', 'users.changed')
  const title = useRef<HTMLHeadingElement>(null)
  const question = useQuestion<Question>(title)
  const [notReactivated, setNotReactivated] = useState<User>()

  function ask(action: UserAction, user: User, button: HTMLElement) {
    setNotReactivated(undefined)
    if (action === 'reactivate') reactivate(user)
    else question.ask({ action, user }, button)
  }

  function reactivate(user: User) {
    api.patch(`/api/users/${user.id}`, { active: true }).then(reload, () => setNotReactivated(user))
  }

  function finish() {
    question.close()
    void reload()
  }

  const { about, close } = question
  const create = (
    <Button variant="primary" onClick={({ currentTarget }) => question.ask({ action: 'create' }, currentTarget)}>
      <UserPlus aria-hidden />
      {es.users.create.title}
    </Button>
  )
  return (
    <Page title={es.sections.users} titleRef={title} action={users && create}>
      {notReactivated && <Message tone="failed">{es.users.reactivate.failed(notReactivated.name)}</Message>}
      {hasFailed && <RetryMessage failure={es.users.loadFailed} onRetry={reload} />}
      {!hasFailed && !users && <Loading>{es.users.loading}</Loading>}
      {users && <UserTable users={users} onAsk={ask} />}
      <Dialog open={question.isOpen} onOpenChange={close}>
        <DialogContent
          aria-describedby={undefined}
          onCloseAutoFocus={question.giveFocusBack}
          className={about && WITH_MANY_FIELDS.includes(about.action) ? 'w-160 gap-4' : undefined}
        >
          {about && <Asked question={about} onCancel={close} onSaved={finish} />}
        </DialogContent>
      </Dialog>
    </Page>
  )
}

function Asked({ question, ...outcome }: UserDialogProps & { question: Question }) {
  switch (question.action) {
    case 'create':
      return <NewUserDialog {...outcome} />
    case 'edit':
      return <EditUserDialog user={question.user} {...outcome} />
    case 'password':
      return <TemporaryPasswordDialog user={question.user} {...outcome} />
    case 'deactivate':
      return <DeactivateDialog user={question.user} {...outcome} />
  }
}
