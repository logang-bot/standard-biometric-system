import { Table, TableBody, TableColumn, TableHeader } from '@/components/ui/table'
import { useUser } from '@/components/useSession'
import type { User } from '@/lib/users'
import { es } from '@/strings/es'
import { ONLY_IN_WIDE_WINDOW, UserRow, type AskUser } from './UserRow'

const { columns } = es.users

export function UserTable({ users, onAsk }: { users: readonly User[]; onAsk: AskUser }) {
  const self = useUser()
  return (
    <Table aria-label={es.sections.users}>
      <TableHeader>
        <tr>
          <TableColumn className="w-[19%]">{columns.name}</TableColumn>
          <TableColumn className={`w-[12%] ${ONLY_IN_WIDE_WINDOW}`}>{columns.username}</TableColumn>
          <TableColumn className="w-[17%]">{columns.role}</TableColumn>
          <TableColumn className="w-[13%]">{columns.status}</TableColumn>
          <TableColumn className="w-[39%]">
            <span className="sr-only">{columns.actions}</span>
          </TableColumn>
        </tr>
      </TableHeader>
      <TableBody>
        {users.map((user, position) => (
          <UserRow key={user.id} user={user} isSelf={user.id === self.id} position={position} onAsk={onAsk} />
        ))}
      </TableBody>
    </Table>
  )
}
