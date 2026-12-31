import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { failure, KEY } from '@/test/FakeServer'
import { user as ana } from '@/test/data'
import { answered, heading, logIn, main, openApp, wait } from '@/test/openApp'

const LOGIN = 'POST /api/session'
const RECOVERY = 'POST /api/recovery'

const field = (name: string) => screen.getByLabelText(name)
const enter = () => main().getByRole('button', { name: 'Entrar' })

async function openLogin() {
  const app = openApp()
  await app.server.connect()
  return app
}

describe('the login', () => {
  it('starts empty, with the focus on the username', async () => {
    await openLogin()
    expect(field('Usuario')).toHaveFocus()
    expect(field('Usuario')).toHaveValue('')
    expect(field('Contraseña')).toHaveValue('')
    expect(within(screen.getByRole('banner')).getByText('Conectado')).toBeInTheDocument()
  })

  it('sends what was written, once, and opens the application', async () => {
    const { server, user } = await openLogin()
    await logIn(user)
    expect(server.sentTo(LOGIN)).toEqual({ username: 'ana.rojas', password: 'una clave' })
    expect(server.timesAsked(LOGIN)).toBe(1)
    expect(heading('Marcaciones')).toBeInTheDocument()
  })

  it('says that it is checking', async () => {
    const { server, user } = await openLogin()
    server.handles(LOGIN, () => new Promise(() => {}))
    await logIn(user)
    expect(main().getByRole('button', { name: 'Entrando…' })).toBeDisabled()
  })

  it('keeps the username and goes to the password when something is wrong', async () => {
    const { server, user } = await openLogin()
    server.fails(LOGIN, 401, 'wrong_credentials')
    await logIn(user)
    expect(main().getByRole('alert')).toHaveTextContent('El usuario o la contraseña no son correctos.')
    expect(field('Usuario')).toHaveValue('ana.rojas')
    expect(field('Contraseña')).toHaveValue('')
    expect(field('Contraseña')).toHaveFocus()
    await user.type(field('Contraseña'), 'o')
    expect(main().queryByRole('alert')).not.toBeInTheDocument()
  })

  it('waits 30 seconds after too many attempts, or until it is someone else', async () => {
    const { server, user } = await openLogin()
    server.fails(LOGIN, 429, 'too_many_attempts')
    await logIn(user)
    const waiting = 'Demasiados intentos. Espera 30 segundos e intenta de nuevo.'
    expect(main().getByRole('status')).toHaveTextContent(waiting)
    expect(enter()).toBeDisabled()
    await wait(30_000)
    expect(enter()).toBeEnabled()
    expect(main().queryByText(waiting)).not.toBeInTheDocument()

    await user.type(field('Contraseña'), 'otra{Enter}')
    await answered()
    expect(enter()).toBeDisabled()
    await user.type(field('Usuario'), 'x')
    expect(enter()).toBeEnabled()
  })

  it('says what is wrong with the server, and keeps what was written', async () => {
    const { server, user } = await openLogin()
    await user.type(field('Usuario'), 'ana.rojas')
    await server.tells('database.changed', { state: 'unavailable' })
    expect(main().getByRole('status')).toHaveTextContent(/PostgreSQL no responde/)
    expect(enter()).toBeDisabled()
    await server.stops()
    expect(main().getByRole('status')).toHaveTextContent(/^El servicio de asistencia no responde/)
    await wait(1000)
    await server.connect()
    expect(main().queryByRole('status')).not.toBeInTheDocument()
    expect(field('Usuario')).toHaveValue('ana.rojas')
    expect(enter()).toBeEnabled()
  })

  it('says it when the request itself fails', async () => {
    const { server, user } = await openLogin()
    server.fails(LOGIN)
    await logIn(user)
    expect(main().getByRole('alert')).toHaveTextContent('La base de datos no está disponible.')
  })
})

describe('a temporary password', () => {
  async function openChoice() {
    const app = await openLogin()
    app.server.loggedIn = ana({ passwordIsTemporary: true })
    app.server.gives('PUT /api/session/password', ana())
    await logIn(app.user)
    return app
  }
  const save = () => main().getByRole('button', { name: 'Guardar y entrar' })

  it('has to be replaced before anything else', async () => {
    const { server, user } = await openChoice()
    expect(heading('Elige tu contraseña')).toBeInTheDocument()
    expect(server.asked).not.toContain('GET /api/terminals')
    await user.type(field('Contraseña nueva'), 'otra clave')
    await user.type(field('Repite la contraseña'), 'otra clave{Enter}')
    await answered()
    await answered()
    expect(server.sentTo('PUT /api/session/password')).toEqual({ newPassword: 'otra clave' })
    expect(heading('Marcaciones')).toBeInTheDocument()
    expect(main().getByText('Todavía no hay ningún terminal')).toBeInTheDocument()
  })

  it('says what is wrong with the new one', async () => {
    const { server, user } = await openChoice()
    await user.type(field('Contraseña nueva'), '12345')
    await user.type(field('Repite la contraseña'), '1234')
    await user.click(save())
    expect(field('Contraseña nueva')).toHaveAccessibleDescription('Usa al menos 8 caracteres.')
    expect(field('Repite la contraseña')).toHaveAccessibleDescription('Las contraseñas no son iguales.')

    server.fails('PUT /api/session/password', 400, 'same_password')
    await user.clear(field('Contraseña nueva'))
    await user.type(field('Contraseña nueva'), 'una clave')
    await user.clear(field('Repite la contraseña'))
    await user.type(field('Repite la contraseña'), 'una clave{Enter}')
    await answered()
    expect(field('Contraseña nueva')).toHaveAccessibleDescription('Elige una distinta de la temporal.')

    server.fails('PUT /api/session/password')
    await user.click(save())
    await answered()
    expect(main().getByRole('alert')).toHaveTextContent('No se pudo guardar la contraseña.')
  })

  it('can be left for later, and the menu of the user only has the way out', async () => {
    const { user } = await openChoice()
    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: /Ana Rojas/ }))
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Cerrar sesión'])
    await user.keyboard('{Escape}')
    await user.click(main().getByRole('button', { name: 'Cerrar sesión' }))
    expect(heading('Iniciar sesión')).toBeInTheDocument()
  })
})

describe('the recovery code', () => {
  async function openRecovery() {
    const app = await openLogin()
    await app.user.click(main().getByRole('link', { name: 'Olvidé mi contraseña' }))
    return app
  }

  async function recover(user: Awaited<ReturnType<typeof openRecovery>>['user']) {
    await user.type(field('Código de recuperación'), 'k7qf 9xhm2rtw')
    await user.type(field('Usuario'), 'ana.rojas')
    await user.type(field('Contraseña nueva'), 'otra clave')
    await user.type(field('Repite la contraseña'), 'otra clave{Enter}')
    await answered()
  }
  const confirm = () => main().getByRole('button', { name: 'Cambiar contraseña y entrar' })

  it('says first what everyone else has to do, and has a way back', async () => {
    const { user } = await openRecovery()
    expect(main().getByRole('status')).toHaveTextContent('Si no eres de Administración, pide una contraseña temporal')
    expect(field('Código de recuperación')).toHaveFocus()
    await user.click(main().getByRole('link', { name: 'Volver a iniciar sesión' }))
    expect(heading('Iniciar sesión')).toBeInTheDocument()
  })

  it('shows the new code before the application', async () => {
    const { server, user } = await openRecovery()
    server.gives(RECOVERY, { key: KEY, user: ana(), recoveryCode: 'AAAA-BBBB-CCCC' })
    await recover(user)
    expect(server.sentTo(RECOVERY)).toEqual({
      code: 'k7qf 9xhm2rtw',
      username: 'ana.rojas',
      newPassword: 'otra clave',
    })
    expect(main().getByText('AAAA-BBBB-CCCC')).toBeInTheDocument()
    await user.click(main().getByRole('button', { name: 'Ya lo anoté' }))
    expect(heading('Marcaciones')).toBeInTheDocument()
  })

  it.each([
    [403, 'wrong_recovery_code', 'Código de recuperación', 'El código no es correcto, o ya se usó.'],
    [409, 'not_an_admin', 'Usuario', 'Ese usuario no es de Administración o está desactivado.'],
  ])('says next to its field that it is %i %s', async (status, code, name, text) => {
    const { server, user } = await openRecovery()
    server.handles(RECOVERY, () => failure(status, code))
    await recover(user)
    expect(field(name)).toHaveAccessibleDescription(text)
    expect(field(name)).toHaveFocus()
    expect(field('Contraseña nueva')).toHaveValue('otra clave')
  })

  it('waits 30 seconds after too many wrong codes', async () => {
    const { server, user } = await openRecovery()
    server.fails(RECOVERY, 429, 'too_many_attempts')
    await recover(user)
    expect(main().getByText('Demasiados intentos. Espera 30 segundos e intenta de nuevo.')).toBeInTheDocument()
    expect(confirm()).toBeDisabled()
    await wait(30_000)
    expect(confirm()).toBeEnabled()
  })

  it('checks every field before sending anything', async () => {
    const { server, user } = await openRecovery()
    await user.click(confirm())
    expect(field('Código de recuperación')).toHaveAccessibleDescription('Escribe el código de recuperación.')
    expect(field('Usuario')).toBeInvalid()
    expect(field('Contraseña nueva')).toBeInvalid()
    expect(server.asked).not.toContain(RECOVERY)
  })
})
