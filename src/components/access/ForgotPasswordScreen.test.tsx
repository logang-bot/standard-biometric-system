import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { failure, KEY } from '@/test/FakeServer'
import { user as ana } from '@/test/data'
import { answered, heading, main, openApp, wait } from '@/test/openApp'

const RECOVERY = 'POST /api/recovery'

const field = (name: string) => screen.getByLabelText(name)

async function openRecovery() {
  const app = openApp()
  await app.server.connect()
  await app.user.click(main().getByRole('link', { name: 'Olvidé mi contraseña' }))
  return app
}

async function recover(user: UserEvent) {
  await user.type(field('Código de recuperación'), 'k7qf 9xhm2rtw')
  await user.type(field('Usuario'), 'ana.rojas')
  await user.type(field('Contraseña nueva'), 'otra clave')
  await user.type(field('Repite la contraseña'), 'otra clave{Enter}')
  await answered()
}
const confirm = () => main().getByRole('button', { name: 'Cambiar contraseña y entrar' })

it('says first what everyone else has to do, and has a way back', async () => {
  const { user } = await openRecovery()
  expect(main().getByRole('status')).toHaveTextContent('Si no administras este sistema, pide una contraseña temporal')
  expect(main().getByText(/usa el último código de recuperación/)).toBeInTheDocument()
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
  expect(heading('Nuevo código de recuperación')).toBeInTheDocument()
  expect(main().getByText('Anótalo en papel y tacha el anterior, que ya no sirve')).toBeInTheDocument()
  expect(main().getByText('AAAA-BBBB-CCCC')).toBeInTheDocument()
  await user.click(main().getByRole('button', { name: 'Ya lo anoté' }))
  expect(heading('Marcaciones')).toBeInTheDocument()
})

it.each([
  [403, 'wrong_recovery_code', 'Código de recuperación', 'El código no es correcto, o ya se usó.'],
  [409, 'not_an_admin', 'Usuario', 'Ese usuario no administra el sistema o está desactivado.'],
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
  const waiting = 'Demasiados intentos. Espera 30 segundos e intenta de nuevo.'
  expect(main().getByText(waiting)).toBeInTheDocument()
  expect(confirm()).toBeDisabled()
  await wait(30_000)
  expect(confirm()).toBeEnabled()
  expect(main().queryByText(waiting)).not.toBeInTheDocument()
})

it('checks every field before sending anything', async () => {
  const { server, user } = await openRecovery()
  await user.click(confirm())
  expect(field('Código de recuperación')).toHaveAccessibleDescription('Escribe el código de recuperación.')
  expect(field('Usuario')).toBeInvalid()
  expect(field('Contraseña nueva')).toBeInvalid()
  expect(server.asked).not.toContain(RECOVERY)
})
