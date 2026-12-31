import { ChevronDown, KeyRound, LogOut } from 'lucide-react'
import { useRef, useState } from 'react'
import { useForAWhile } from '@/lib/useForAWhile'
import type { User } from '@/lib/users'
import { es } from '@/strings/es'
import { ChangePasswordDialog } from './access/ChangePasswordDialog'
import { Notice, NOTICE_MS } from './Notice'
import { Button } from './ui/button'
import { Dialog, DialogContent } from './ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu'
import { useSession } from './useSession'

/** Who is using the application, and what they can do with their account. */
export function UserMenu({ user }: { user: User }) {
  const { logOut } = useSession()
  const [isChanging, setChanging] = useState(false)
  const hasChanged = useForAWhile(NOTICE_MS)
  const button = useRef<HTMLButtonElement>(null)

  function finish() {
    setChanging(false)
    hasChanged.start()
  }

  function giveFocusBack(event: Event) {
    event.preventDefault()
    button.current?.focus()
  }

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button ref={button} variant="plain" className="min-w-0 shrink">
            <span className="max-w-60 truncate">{user.name}</span>
            <span className="text-sm font-normal text-muted-foreground">{es.access.roles[user.role]}</span>
            <ChevronDown aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {!user.passwordIsTemporary && (
            <DropdownMenuItem onSelect={() => setChanging(true)}>
              <KeyRound aria-hidden />
              {es.access.change.title}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={logOut}>
            <LogOut aria-hidden />
            {es.access.logOut}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={isChanging} onOpenChange={setChanging}>
        <DialogContent aria-describedby={undefined} onCloseAutoFocus={giveFocusBack}>
          <ChangePasswordDialog onCancel={() => setChanging(false)} onSaved={finish} />
        </DialogContent>
      </Dialog>
      {hasChanged.isTrue && <Notice>{es.access.change.done}</Notice>}
    </>
  )
}
