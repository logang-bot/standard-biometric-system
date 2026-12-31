import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { KEY } from '@/test/FakeServer'
import { user as ana } from '@/test/data'
import { answered, heading, main, openApp, wait } from '@/test/openApp'

const SETUP = 'POST /api/setup'
const CODE = 'K7QF-9XHM-2RTW'

const field = (name: string) => screen.getByLabelText(name)
const confirm = () => main().getByRole('button', { name: 'Crear cuenta' })

async function openSetup() {
  const app = openApp()
  app.server.gives('GET /api/setup', { needed: true })
  app.server.gives(SETUP, { key: KEY, user: ana(), recoveryCode: CODE })
  await app.server.connect()
  return app
}

async function fillIn(user: UserEvent) {
  await user.type(field('Nombre de la empresa'), 'Comercial Illimani')
  await user.type(field('Nombre completo'), 'Ana Rojas')
  await user.type(field('Usuario'), 'ana.rojas')
  await user.type(field('Contraseña'), 'una clave')
  await user.type(field('Repite la contraseña'), 'una clave')
}

it('starts in the first field, without a menu or a user', async () => {
  await openSetup()
  expect(heading('Configuración inicial')).toBeInTheDocument()
  expect(field('Nombre de la empresa')).toHaveFocus()
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  expect(within(screen.getByRole('banner')).getByText('Conectado')).toBeInTheDocument()
  expect(within(screen.getByRole('banner')).queryByRole('button')).not.toBeInTheDocument()
})

it('saves everything, shows the code, and only the button opens the application', async () => {
  const { server, user } = await openSetup()
  await fillIn(user)
  await user.click(confirm())
  await answered()
  expect(server.sentTo(SETUP)).toEqual({
    companyName: 'Comercial Illimani',
    name: 'Ana Rojas',
    username: 'ana.rojas',
    password: 'una clave',
  })
  expect(heading('Código de recuperación')).toBeInTheDocument()
  expect(main().queryByText(/anterior/)).not.toBeInTheDocument()
  expect(main().getByText(CODE)).toBeInTheDocument()
  expect(main().getByText('ana.rojas')).toBeInTheDocument()
  await user.keyboard('{Escape}')
  await user.click(document.body)
  expect(main().getByText(CODE)).toBeInTheDocument()
  await user.click(main().getByRole('button', { name: 'Ya lo anoté' }))
  await answered()
  expect(heading('Marcaciones')).toBeInTheDocument()
  expect(main().getByText('Todavía no hay ningún terminal')).toBeInTheDocument()
  expect(screen.queryByText(CODE)).not.toBeInTheDocument()
})

it('says what is wrong with each field, and sends nothing', async () => {
  const { server, user } = await openSetup()
  await user.type(field('Usuario'), 'añá')
  await user.type(field('Contraseña'), '12345')
  await user.type(field('Repite la contraseña'), '1234')
  await user.click(confirm())
  expect(field('Nombre de la empresa')).toHaveAccessibleDescription('Escribe el nombre de la empresa.')
  expect(field('Nombre completo')).toHaveAccessibleDescription('Escribe tu nombre.')
  expect(field('Usuario')).toHaveAccessibleDescription(/^Usa de 3 a 30 caracteres/)
  expect(field('Contraseña')).toHaveAccessibleDescription('Usa al menos 8 caracteres.')
  expect(field('Repite la contraseña')).toHaveAccessibleDescription('Las contraseñas no son iguales.')
  expect(field('Nombre de la empresa')).toHaveFocus()
  expect(field('Usuario')).toHaveValue('añá')
  expect(server.asked).not.toContain(SETUP)
  await user.type(field('Nombre de la empresa'), 'I')
  expect(field('Nombre de la empresa')).toBeValid()
  expect(field('Nombre completo')).toBeInvalid()
})

it('goes to what is still wrong each time that it is sent, and not while writing', async () => {
  const { server, user } = await openSetup()
  await user.click(confirm())
  await user.type(field('Nombre de la empresa'), 'Illimani')
  expect(field('Nombre de la empresa')).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(field('Nombre completo')).toHaveFocus()
  await user.click(confirm())
  expect(field('Nombre completo')).toHaveFocus()
  expect(server.asked).not.toContain(SETUP)
})

it('keeps what was written when it could not be saved', async () => {
  const { server, user } = await openSetup()
  server.fails(SETUP)
  await fillIn(user)
  await user.click(confirm())
  await answered()
  expect(main().getByRole('alert')).toHaveTextContent('No se pudo crear la cuenta. Intenta de nuevo en unos segundos.')
  expect(field('Nombre completo')).toHaveValue('Ana Rojas')
  expect(field('Contraseña')).toHaveValue('una clave')
  expect(confirm()).toBeEnabled()
})

it('is sent once, even if someone goes on writing meanwhile', async () => {
  const { server, user } = await openSetup()
  server.handles(SETUP, () => new Promise(() => {}))
  await fillIn(user)
  await user.click(confirm())
  await user.type(field('Nombre completo'), 'x{Enter}')
  expect(main().getByRole('button', { name: 'Creando…' })).toBeDisabled()
  expect(server.timesAsked(SETUP)).toBe(1)
})

it('says that the username belongs to an earlier user', async () => {
  const { server, user } = await openSetup()
  server.fails(SETUP, 409, 'username_taken')
  await fillIn(user)
  await user.click(confirm())
  await answered()
  expect(field('Usuario')).toHaveAccessibleDescription('Ya hay un usuario con ese nombre de usuario.')
  expect(field('Usuario')).toHaveFocus()
})

it('goes to the login when another window did it first', async () => {
  const { server, user } = await openSetup()
  server.fails(SETUP, 409, 'setup_done')
  await fillIn(user)
  await user.click(confirm())
  await answered()
  expect(heading('Iniciar sesión')).toBeInTheDocument()
  expect(main().getByRole('status')).toHaveTextContent('La configuración inicial ya estaba hecha. Inicia sesión.')
})

it('hides the form while there is no database, and returns with what was written', async () => {
  const { server, user } = await openSetup()
  await user.type(field('Nombre completo'), 'Ana')
  await server.tells('database.changed', { state: 'unavailable' })
  expect(main().getByText('Se podrá continuar cuando haya conexión.')).toBeInTheDocument()
  expect(main().getByText('Base de datos: Sin conexión, reintentando…')).toBeInTheDocument()
  expect(screen.queryByLabelText('Nombre completo')).not.toBeInTheDocument()
  await server.tells('database.changed', { state: 'connected', schemaVersion: 3 })
  await wait(0)
  expect(field('Nombre completo')).toHaveValue('Ana')
})

it('returns to the field that was being written, so that a password never ends in another one', async () => {
  const { server, user } = await openSetup()
  await user.type(field('Contraseña'), 'una ')
  await server.tells('database.changed', { state: 'unavailable' })
  await server.tells('database.changed', { state: 'connected', schemaVersion: 3 })
  await wait(0)
  expect(field('Contraseña')).toHaveFocus()
  await user.keyboard('clave')
  expect(field('Contraseña')).toHaveValue('una clave')
  expect(field('Nombre de la empresa')).toHaveValue('')
})
