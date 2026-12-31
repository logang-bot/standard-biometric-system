import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { luis, user as ana } from '@/test/data'
import { dialog, fillIn, heading, main, rowsOf } from '@/test/openApp'
import { LIST, openUsers, saved } from '@/test/openUsers'

const CREATE = 'POST /api/users'
const CHANGE = 'PATCH /api/users/2'

const button = (name: string) => main().getByRole('button', { name })
const field = (name: string) => dialog().getByLabelText(name)
const confirm = (name: string) => dialog().getByRole('button', { name })
const role = (name: string) => dialog().getByRole('radio', { name })

describe('creating', () => {
  const texts = {
    'Nombre completo': 'Carla Mamani',
    Usuario: 'carla',
    'Contraseña temporal': 'temporal 1',
    'Repite la contraseña': 'temporal 1',
  }

  async function openNew() {
    const app = await openUsers([ana()])
    await app.user.click(button('Nuevo usuario'))
    return app
  }

  it('sends the user with their role, and the list has them', async () => {
    const { server, user } = await openNew()
    expect(field('Nombre completo')).toHaveFocus()
    server.gives(CREATE, luis())
    server.gives(LIST, [ana(), luis()])
    await fillIn(user, dialog(), texts)
    await user.click(role('Recursos Humanos'))
    await user.click(confirm('Crear usuario'))
    await saved()
    expect(server.sentTo(CREATE)).toEqual({
      name: 'Carla Mamani',
      username: 'carla',
      role: 'hr',
      password: 'temporal 1',
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(rowsOf('Usuarios')).toHaveLength(2)
    expect(button('Nuevo usuario')).toHaveFocus()
  })

  it('says what is missing in each field, with no role chosen beforehand', async () => {
    const { server, user } = await openNew()
    for (const name of ['Administración', 'Recursos Humanos', 'Solo lectura']) expect(role(name)).not.toBeChecked()
    await fillIn(user, dialog(), { 'Contraseña temporal': '12345', 'Repite la contraseña': '1234' })
    await user.click(confirm('Crear usuario'))
    expect(field('Nombre completo')).toHaveAccessibleDescription('Escribe un nombre.')
    expect(field('Usuario')).toHaveAccessibleDescription(/^Usa de 3 a 30 caracteres/)
    expect(dialog().getByRole('radiogroup', { name: 'Rol' })).toHaveAccessibleDescription('Elige un rol.')
    expect(field('Contraseña temporal')).toHaveAccessibleDescription('Usa al menos 8 caracteres.')
    expect(field('Repite la contraseña')).toHaveAccessibleDescription('Las contraseñas no son iguales.')
    expect(server.asked).not.toContain(CREATE)
    await user.click(role('Solo lectura'))
    expect(dialog().queryByText('Elige un rol.')).not.toBeInTheDocument()
  })

  it('goes to the role when it is the only thing missing', async () => {
    const { user } = await openNew()
    await fillIn(user, dialog(), texts)
    await user.click(confirm('Crear usuario'))
    expect(dialog().getByRole('radiogroup', { name: 'Rol' })).toHaveFocus()
  })

  it.each([
    [409, 'username_taken', 'Ya hay un usuario con ese nombre de usuario.'],
    [503, 'database_unavailable', 'No se pudo crear el usuario. Intenta de nuevo en unos segundos.'],
  ])('stays open with everything after %i %s', async (status, code, text) => {
    const { server, user } = await openNew()
    server.fails(CREATE, status, code)
    await fillIn(user, dialog(), texts)
    await user.click(role('Administración'))
    await user.click(confirm('Crear usuario'))
    await saved()
    expect(dialog().getByRole('alert')).toHaveTextContent(text)
    expect(field('Nombre completo')).toHaveValue('Carla Mamani')
    expect(field('Contraseña temporal')).toHaveValue('temporal 1')
    expect(role('Administración')).toBeChecked()
  })
})

describe('editing', () => {
  async function openEdit(name = 'Editar a Luis Vargas') {
    const app = await openUsers()
    await app.user.click(button(name))
    return app
  }

  it('starts with the data of the user, and sends the changes', async () => {
    const { server, user } = await openEdit()
    expect(field('Nombre completo')).toHaveValue('Luis Vargas')
    expect(role('Recursos Humanos')).toBeChecked()
    expect(dialog().queryByLabelText('Contraseña temporal')).not.toBeInTheDocument()
    server.gives(CHANGE, luis())
    await fillIn(user, dialog(), { Usuario: 'luis' })
    await user.click(role('Solo lectura'))
    await user.click(confirm('Guardar cambios'))
    await saved()
    expect(server.sentTo(CHANGE)).toEqual({ name: 'Luis Vargas', username: 'luis', role: 'read_only' })
    expect(button('Editar a Luis Vargas')).toHaveFocus()
  })

  it.each([
    [409, 'username_taken', 'Ya hay un usuario con ese nombre de usuario.'],
    [409, 'last_admin', 'Tiene que haber otra persona activa de Administración antes de cambiar este rol.'],
    [500, 'internal', 'No se pudieron guardar los cambios. Intenta de nuevo en unos segundos.'],
  ])('explains %i %s', async (status, code, text) => {
    const { server, user } = await openEdit()
    server.fails(CHANGE, status, code)
    await user.click(confirm('Guardar cambios'))
    await saved()
    expect(dialog().getByRole('alert')).toHaveTextContent(text)
  })

  it('needs a name and a valid username', async () => {
    const { server, user } = await openEdit()
    await fillIn(user, dialog(), { 'Nombre completo': '  ', Usuario: 'ñ' })
    await user.click(confirm('Guardar cambios'))
    expect(field('Nombre completo')).toHaveAccessibleDescription('Escribe un nombre.')
    expect(field('Usuario')).toBeInvalid()
    expect(server.asked).not.toContain(CHANGE)
  })

  it('an admin who changes their own role leaves the section', async () => {
    const { server, user } = await openEdit('Editar a Ana Rojas')
    server.gives('PATCH /api/users/1', ana({ role: 'hr' }))
    await user.click(role('Recursos Humanos'))
    await user.click(confirm('Guardar cambios'))
    await server.tells('session.changed', ana({ role: 'hr' }))
    await saved()
    expect(heading('Marcaciones')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
