import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { luis, user as ana } from '@/test/data'
import { answered, dialog, heading, main, openConnectedApp, section, wait } from '@/test/openApp'

const PASSWORD = 'PUT /api/session/password'

const button = () => within(screen.getByRole('banner')).getByRole('button')
const field = (name: string) => dialog().getByLabelText(name)

async function openChange() {
  const app = await openConnectedApp()
  app.server.gives(PASSWORD, ana())
  await app.user.click(button())
  await app.user.click(screen.getByRole('menuitem', { name: 'Cambiar contraseña' }))
  await wait(300)
  return app
}

async function fillIn(user: UserEvent, [current, password, repeated]: [string, string, string]) {
  await user.type(field('Contraseña actual'), `${current}{Tab}`)
  await user.type(field('Contraseña nueva'), password)
  await user.type(field('Repite la contraseña'), `${repeated}{Enter}`)
  await answered()
}

it('says who is using the application and their role', async () => {
  await openConnectedApp({ as: luis() })
  expect(button()).toHaveTextContent('Luis VargasRecursos Humanos')
})

it('works with the keyboard, and Escape gives the focus back', async () => {
  const { user } = await openConnectedApp()
  button().focus()
  await user.keyboard('{Enter}')
  await wait(0)
  expect(screen.getByRole('menuitem', { name: 'Cambiar contraseña' })).toHaveFocus()
  await user.keyboard('{ArrowDown}')
  expect(screen.getByRole('menuitem', { name: 'Cerrar sesión' })).toHaveFocus()
  await user.keyboard('{Escape}')
  await wait(0)
  expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  expect(button()).toHaveFocus()
})

it('changes the password, and says it for a moment', async () => {
  const { server, user } = await openChange()
  expect(field('Contraseña actual')).toHaveFocus()
  await fillIn(user, ['una clave', 'otra clave', 'otra clave'])
  await wait(300)
  expect(server.sentTo(PASSWORD)).toEqual({ currentPassword: 'una clave', newPassword: 'otra clave' })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByText('Tu contraseña se cambió.')).toBeInTheDocument()
  expect(button()).toHaveFocus()
  await wait(3500)
  expect(screen.queryByText('Tu contraseña se cambió.')).not.toBeInTheDocument()
})

it('says what is wrong next to each field', async () => {
  const { server, user } = await openChange()
  await fillIn(user, ['', '12345', '1234'])
  expect(field('Contraseña actual')).toHaveAccessibleDescription('Escribe tu contraseña actual.')
  expect(field('Contraseña nueva')).toHaveAccessibleDescription('Usa al menos 8 caracteres.')
  expect(field('Repite la contraseña')).toHaveAccessibleDescription('Las contraseñas no son iguales.')
  expect(server.asked).not.toContain(PASSWORD)
})

it.each([
  ['wrong_password', 403, 'Contraseña actual', 'Esta no es tu contraseña actual.'],
  ['same_password', 400, 'Contraseña nueva', 'Elige una distinta de la actual.'],
])('explains %s', async (code, status, name, text) => {
  const { server, user } = await openChange()
  server.fails(PASSWORD, status, code)
  await fillIn(user, ['incorrecta', 'otra clave', 'otra clave'])
  expect(field(name)).toHaveAccessibleDescription(text)
  expect(field(name)).toHaveFocus()
})

it.each([
  ['database_unavailable', 503, 'No se pudo cambiar la contraseña. Intenta de nuevo en unos segundos.'],
  ['too_many_attempts', 429, 'Demasiados intentos. Espera 30 segundos e intenta de nuevo.'],
])('keeps what was written after %s', async (code, status, text) => {
  const { server, user } = await openChange()
  server.fails(PASSWORD, status, code)
  await fillIn(user, ['una clave', 'otra clave', 'otra clave'])
  expect(dialog().getByText(text)).toBeInTheDocument()
  expect(field('Contraseña nueva')).toHaveValue('otra clave')
})

it('sends nothing during the 30 seconds after too many wrong passwords', async () => {
  const { server, user } = await openChange()
  server.fails(PASSWORD, 429, 'too_many_attempts')
  await fillIn(user, ['incorrecta', 'otra clave', 'otra clave'])
  const confirm = () => dialog().getByRole('button', { name: 'Cambiar contraseña' })
  const waiting = 'Demasiados intentos. Espera 30 segundos e intenta de nuevo.'
  await user.type(field('Contraseña actual'), 'x')
  expect(dialog().getByText(waiting)).toBeInTheDocument()
  expect(confirm()).toBeDisabled()
  await wait(30_000)
  expect(dialog().queryByText(waiting)).not.toBeInTheDocument()
  expect(confirm()).toBeEnabled()
})

it('says that the password changed even if the dialog was closed meanwhile', async () => {
  const { server, user } = await openChange()
  let answer: (response: { status: number; body: unknown }) => void = () => {}
  server.handles(PASSWORD, () => new Promise((resolve) => (answer = resolve)))
  await fillIn(user, ['una clave', 'otra clave', 'otra clave'])
  await user.click(dialog().getByRole('button', { name: 'Cancelar' }))
  await wait(300)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  answer({ status: 200, body: ana() })
  await answered()
  expect(screen.getByText('Tu contraseña se cambió.')).toBeInTheDocument()
})

it.each([true, false])('logs out when the server answers: %s', async (answers) => {
  const { server, user } = await openConnectedApp()
  await user.click(section('Terminales'))
  if (!answers) {
    server.fails('DELETE /api/session')
    await server.stops()
  }
  await user.click(button())
  await user.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))
  await answered()
  expect(heading('Iniciar sesión')).toBeInTheDocument()
  expect(server.asked).toContain('DELETE /api/session')
  expect(main().queryByText(/terminó/)).not.toBeInTheDocument()
  expect(within(screen.getByRole('banner')).queryByRole('button')).not.toBeInTheDocument()
})
