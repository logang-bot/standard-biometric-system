import { luis, user as ana } from '@/test/data'
import { answered, openConnectedApp, section, wait } from '@/test/openApp'

export const LIST = 'GET /api/users'

export const marta = ana({ id: 3, username: 'marta', name: 'Marta Quispe', role: 'read_only' })

export const pedro = luis({ id: 4, username: 'pedro.lima', name: 'Pedro Lima', active: false })

/** The section Usuarios, in the window of Ana. */
export async function openUsers(users = [ana(), luis(), marta, pedro]) {
  const app = await openConnectedApp()
  app.server.gives(LIST, users)
  await app.user.click(section('Usuarios'))
  await answered()
  return app
}

/** The answer arrived, and the dialog closed if it had to. */
export async function saved() {
  await answered()
  await wait(300)
}
