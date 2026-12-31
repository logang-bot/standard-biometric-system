import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { user as ana } from '@/test/data'
import { answered, heading, logIn, main, openApp, openConnectedApp, wait } from '@/test/openApp'

const LOGIN = 'POST /api/session'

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

  it('sends nothing with a field empty, because it would count as a wrong attempt', async () => {
    const { server, user } = await openLogin()
    await user.click(enter())
    expect(field('Usuario')).toHaveAccessibleDescription('Escribe tu usuario.')
    expect(field('Contraseña')).toHaveAccessibleDescription('Escribe tu contraseña.')
    expect(field('Usuario')).toHaveFocus()
    await user.type(field('Usuario'), 'ana.rojas{Enter}')
    expect(field('Usuario')).toBeValid()
    expect(field('Contraseña')).toHaveFocus()
    expect(server.asked).not.toContain(LOGIN)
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
    expect(main().getByRole('status')).toHaveTextContent(/^Base de datos: Sin conexión, reintentando….*avisa a quien cuida esta PC/)
    expect(enter()).toBeDisabled()
    await server.stops()
    expect(main().getByRole('status')).toHaveTextContent(/^Servidor: Sin conexión, reintentando…El servicio de asistencia no responde/)
    await wait(1000)
    await server.connect()
    expect(main().queryByRole('status')).not.toBeInTheDocument()
    expect(field('Usuario')).toHaveValue('ana.rojas')
    expect(enter()).toBeEnabled()
  })

  it('says it when the request itself fails, and keeps the password, which was not refused', async () => {
    const { server, user } = await openLogin()
    server.fails(LOGIN)
    await logIn(user)
    expect(main().getByRole('alert')).toHaveTextContent('La base de datos no está disponible.')
    expect(field('Contraseña')).toHaveValue('una clave')
  })

  it('does not say again why the session closed once someone has tried', async () => {
    const { server, user } = await openConnectedApp()
    await server.tells('session.ended')
    const farewell = 'Tu sesión terminó. Inicia sesión de nuevo.'
    expect(main().getByText(farewell)).toBeInTheDocument()
    server.fails(LOGIN, 401, 'wrong_credentials')
    await logIn(user)
    await user.type(field('Contraseña'), 'o')
    expect(main().queryByText(farewell)).not.toBeInTheDocument()
  })

  it('keeps the username and the wait while someone looks at the recovery', async () => {
    const { server, user } = await openLogin()
    server.fails(LOGIN, 429, 'too_many_attempts')
    await logIn(user)
    await user.click(main().getByRole('link', { name: 'Olvidé mi contraseña' }))
    expect(field('Usuario')).toHaveValue('ana.rojas')
    await user.click(main().getByRole('link', { name: 'Volver a iniciar sesión' }))
    expect(field('Usuario')).toHaveValue('ana.rojas')
    expect(field('Contraseña')).toHaveValue('')
    expect(enter()).toBeDisabled()
    await wait(30_000)
    expect(enter()).toBeEnabled()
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
