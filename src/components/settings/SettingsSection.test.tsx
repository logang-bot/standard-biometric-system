import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { answered, dialog, fillIn, heading, main, openConnectedApp, section, wait } from '@/test/openApp'

const COMPANY = 'GET /api/company'
const RENAME = 'PUT /api/company'
const ANOTHER = 'POST /api/recovery-code'
const SAVED = 'Se guardó el nombre de la empresa.'

const name = () => main().getByLabelText('Nombre de la empresa')
const button = (called: string) => main().getByRole('button', { name: called })

async function openSettings() {
  const app = await openConnectedApp()
  app.server.gives(COMPANY, { name: 'Illimani' })
  await app.user.click(section('Ajustes'))
  await answered()
  return app
}

describe('the company', () => {
  it('has its name as it was saved, without the current code', async () => {
    await openSettings()
    expect(name()).toHaveValue('Illimani')
    expect(button('Crear otro código')).toBeInTheDocument()
    expect(main().queryByText(/\w{4}-\w{4}-\w{4}/)).not.toBeInTheDocument()
  })

  it('is saved, and says it for a moment', async () => {
    const { server, user } = await openSettings()
    server.gives(RENAME, { name: 'Comercial Illimani' })
    await fillIn(user, main(), { 'Nombre de la empresa': 'Comercial Illimani' })
    await user.click(button('Guardar'))
    await answered()
    expect(server.sentTo(RENAME)).toEqual({ name: 'Comercial Illimani' })
    expect(main().getByText(SAVED)).toBeInTheDocument()
    expect(name()).toHaveValue('Comercial Illimani')
    await wait(4000)
    expect(main().queryByText(SAVED)).not.toBeInTheDocument()
  })

  it('does not say that it was saved next to what is being written', async () => {
    const { server, user } = await openSettings()
    server.gives(RENAME, { name: 'Illimani' })
    await user.click(button('Guardar'))
    await answered()
    expect(main().getByText(SAVED)).toBeInTheDocument()
    await fillIn(user, main(), { 'Nombre de la empresa': 'Otra' })
    expect(main().queryByText(SAVED)).not.toBeInTheDocument()
  })

  it('needs a name', async () => {
    const { server, user } = await openSettings()
    await fillIn(user, main(), { 'Nombre de la empresa': '   ' })
    await user.click(button('Guardar'))
    expect(name()).toHaveAccessibleDescription('Escribe el nombre de la empresa.')
    expect(server.asked).not.toContain(RENAME)
  })

  it('keeps what was written when it could not be saved', async () => {
    const { server, user } = await openSettings()
    server.fails(RENAME)
    await fillIn(user, main(), { 'Nombre de la empresa': 'Otra' })
    await user.click(button('Guardar'))
    await answered()
    expect(main().getByRole('alert')).toHaveTextContent('No se pudo guardar. Intenta de nuevo en unos segundos.')
    expect(name()).toHaveValue('Otra')
  })

  it('says that the settings could not be loaded, and tries again', async () => {
    const { server, user } = await openConnectedApp()
    server.fails(COMPANY)
    await user.click(section('Ajustes'))
    await answered()
    expect(main().getByRole('alert')).toHaveTextContent('No se pudieron cargar los ajustes')
    server.gives(COMPANY, { name: 'Illimani' })
    await user.click(button('Reintentar'))
    await answered()
    expect(name()).toHaveValue('Illimani')
  })

  it('is quiet while it loads', async () => {
    const { server, user } = await openConnectedApp()
    server.handles(COMPANY, () => new Promise(() => {}))
    await user.click(section('Ajustes'))
    expect(main().getByText('Cargando ajustes…')).toBeInTheDocument()
  })
})

describe('another recovery code', () => {
  async function openQuestion() {
    const app = await openSettings()
    await app.user.click(button('Crear otro código'))
    return app
  }
  const confirm = () => dialog().getByRole('button', { name: 'Crear otro código' })

  it('is shown after writing the password, and then returns to Ajustes', async () => {
    const { server, user } = await openQuestion()
    expect(screen.getByRole('dialog')).toHaveTextContent('El código anterior dejará de servir.')
    server.gives(ANOTHER, { recoveryCode: 'K7QF-9XHM-2RTW' })
    await fillIn(user, dialog(), { 'Tu contraseña': 'una clave' })
    await user.click(confirm())
    await answered()
    expect(server.sentTo(ANOTHER)).toEqual({ currentPassword: 'una clave' })
    expect(heading('Nuevo código de recuperación')).toBeInTheDocument()
    expect(main().getByText('K7QF-9XHM-2RTW')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(button('Ya lo anoté'))
    expect(heading('Ajustes')).toBeInTheDocument()
    expect(screen.queryByText('K7QF-9XHM-2RTW')).not.toBeInTheDocument()
  })

  it.each([
    [403, 'wrong_password', 'Esta no es tu contraseña actual.'],
    [503, 'database_unavailable', 'No se pudo crear el código. Intenta de nuevo en unos segundos.'],
  ])('explains %i %s', async (status, code, text) => {
    const { server, user } = await openQuestion()
    server.fails(ANOTHER, status, code)
    await fillIn(user, dialog(), { 'Tu contraseña': 'incorrecta' })
    await user.click(confirm())
    await answered()
    expect(dialog().getByRole('alert')).toHaveTextContent(text)
  })

  it('waits 30 seconds after too many wrong passwords', async () => {
    const { server, user } = await openQuestion()
    server.fails(ANOTHER, 429, 'too_many_attempts')
    await fillIn(user, dialog(), { 'Tu contraseña': 'incorrecta' })
    await user.click(confirm())
    await answered()
    expect(confirm()).toBeDisabled()
    await wait(30_000)
    expect(confirm()).toBeEnabled()
  })
})
