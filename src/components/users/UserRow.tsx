import { Ban } from 'lucide-react'
import { useState } from 'react'
import { Tag } from '@/components/Tag'
import { Button } from '@/components/ui/button'
import { TableCell, TableRow, TableRowName } from '@/components/ui/table'
import { risingAfter } from '@/lib/rising'
import type { User } from '@/lib/users'
import { es } from '@/strings/es'

export type UserAction = 'edit' | 'password' | 'deactivate' | 'reactivate'

export type AskUser = (action: UserAction, user: User, button: HTMLElement) => void

interface UserRowProps {
  user: User
  isSelf: boolean
  position: number
  onAsk: AskUser
}

/** Where the whole row doesn't fit, the username goes below the name. */
export const ONLY_IN_WIDE_WINDOW = '@max-[1250px]/window:hidden'
const ONLY_IN_NARROW_WINDOW = 'hidden @max-[1250px]/window:block'

/** Nobody gives a temporary password to themselves: they know the one they
 *  have, or an admin gives it to them. */
function actionsFor(user: User, isSelf: boolean): readonly UserAction[] {
  if (!user.active) return ['edit', 'reactivate']
  return isSelf ? ['edit', 'deactivate'] : ['edit', 'password', 'deactivate']
}

export function UserRow({ user, isSelf, position, onAsk }: UserRowProps) {
  const [animationDelay] = useState(() => risingAfter(position))
  return (
    <TableRow className="rising" style={{ animationDelay }}>
      <TableRowName className={user.active ? undefined : 'font-normal text-muted-foreground'}>
        <span className="flex flex-wrap @max-[1250px]/window:min-w-28 items-center gap-x-2 gap-y-1 wrap-anywhere">
          {user.name}
          {isSelf && <Tag look="you">{es.users.you}</Tag>}
        </span>
        <span className={`text-sm font-normal wrap-anywhere text-muted-foreground ${ONLY_IN_NARROW_WINDOW}`}>
          {user.username}
        </span>
      </TableRowName>
      <TableCell className={`wrap-anywhere ${ONLY_IN_WIDE_WINDOW}`}>{user.username}</TableCell>
      <TableCell>{es.access.roles[user.role]}</TableCell>
      <TableCell>
        <Tag>
          {!user.active && <Ban aria-hidden />}
          {user.active ? es.users.active : es.users.inactive}
        </Tag>
      </TableCell>
      <TableCell className="py-1 text-right">
        <div className="flex justify-end gap-2 @max-[1250px]/window:flex-wrap">
          {actionsFor(user, isSelf).map((action) => (
            <Button
              key={action}
              aria-label={es.users[action].actionOn(user.name)}
              onClick={({ currentTarget }) => onAsk(action, user, currentTarget)}
            >
              {es.users[action].action}
            </Button>
          ))}
        </div>
      </TableCell>
    </TableRow>
  )
}
