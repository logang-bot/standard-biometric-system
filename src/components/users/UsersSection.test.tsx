import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { luis, user as ana } from '@/test/data'
import { answered, dialog, fillIn, main, openConnectedApp, rowsOf, section, wait } from '@/test/openApp'
import { LIST, marta, openUsers, pedro, saved } from '@/test/openUsers'

const CHANGE = 'PATCH /api/users/2'
const PASSWORD = 'PUT /api/users/2/password'

const button = (name: string) => main().getByRole('button', { name })
const field = (name: string) => dialog().getByLabelText(name)
const confirm = (name: string) => dialog().getByRole('button', { name })

describe('the list', () => {
  it('has everyone with their role and state in words, and what can be done', async () => {
    await openUsers()
    expect(rowsOf('Usuarios')).toEqual([
      ['Ana RojasTúana.rojas', 'ana.rojas', 'Administración', 'Activo', 'EditarDesactivar'],
      ['Luis Vargasluis.vargas', 'luis.vargas', 'Recursos Humanos', 'Activo', 'EditarNueva contraseñaDesactivar'],
      ['Marta Quispemarta', 'marta', 'Solo lectura', 'Activo', 'EditarNueva contraseñaDesactivar'],
      ['Pedro Limapedro.lima', 'pedro.lima', 'Recursos Humanos', 'Desactivado', 'EditarReactivar'],
    ])
  })

  it('follows what is changed in other windows', async () => {
    const { server } = await openUsers([ana()])
    server.gives(LIST, [ana(), luis()])
    await server.tells('users.changed')
    await answered()
    expect(rowsOf('Usuarios')).toHaveLength(2)
  })

  it('is quiet while it loads', async () => {
    const { server, user } = await openConnectedApp()
    server.handles(LIST, () => new Promise(() => {}))
    await user.click(section('Usuarios'))
    expect(main().getByText('Cargando usuarios…')).toBeInTheDocument()
    expect(main().queryByRole('button')).not.toBeInTheDocument()
  })

  it('says that it could not be loaded, and tries again', async () => {
    const { server, user } = await openConnectedApp()
    server.fails(LIST)
    await user.click(section('Usuarios'))
    await answered()
    expect(main().getByRole('alert')).toHaveTextContent('No se pudieron cargar los usuariosIntenta de nuevo')
    server.gives(LIST, [ana()])
    await user.click(button('Reintentar'))
    await answered()
    expect(rowsOf('Usuarios')).toHaveLength(1)
    expect(main().queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('a temporary password', () => {
  async function openPassword() {
    const app = await openUsers()
    await app.user.click(button('Nueva contraseña para Luis Vargas'))
    return app
  }

  it('is written twice, and says whose it is', async () => {
    const { server, user } = await openPassword()
    expect(screen.getByRole('dialog', { name: 'Contraseña temporal para Luis Vargas' })).toHaveTextContent('en persona')
    server.gives(PASSWORD, luis({ passwordIsTemporary: true }))
    await fillIn(user, dialog(), { 'Contraseña temporal': 'temporal 1', 'Repite la contraseña': 'temporal 2' })
    await user.click(confirm('Guardar contraseña'))
    expect(field('Repite la contraseña')).toHaveAccessibleDescription('Las contraseñas no son iguales.')
    await fillIn(user, dialog(), { 'Repite la contraseña': 'temporal 1' })
    await user.click(confirm('Guardar contraseña'))
    await saved()
    expect(server.sentTo(PASSWORD)).toEqual({ password: 'temporal 1' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('stays open when it could not be saved', async () => {
    const { server, user } = await openPassword()
    server.fails(PASSWORD)
    await fillIn(user, dialog(), { 'Contraseña temporal': 'temporal 1', 'Repite la contraseña': 'temporal 1' })
    await user.click(confirm('Guardar contraseña'))
    await saved()
    expect(dialog().getByRole('alert')).toHaveTextContent('No se pudo guardar la contraseña.')
    expect(field('Contraseña temporal')).toHaveValue('temporal 1')
  })
})

describe('deactivating and reactivating', () => {
  async function openDeactivate() {
    const app = await openUsers()
    await app.user.click(button('Desactivar a Luis Vargas'))
    return app
  }

  it('says what will happen, and does it after confirming', async () => {
    const { server, user } = await openDeactivate()
    expect(screen.getByRole('dialog', { name: '¿Desactivar a Luis Vargas?' })).toHaveTextContent('se conserva')
    server.gives(CHANGE, luis({ active: false }))
    server.gives(LIST, [ana(), marta, luis({ active: false }), pedro])
    await user.click(confirm('Desactivar usuario'))
    await saved()
    expect(server.sentTo(CHANGE)).toEqual({ active: false })
    expect(rowsOf('Usuarios')[2]).toContain('Desactivado')
  })

  it('changes nothing when it is cancelled', async () => {
    const { server, user } = await openDeactivate()
    await user.click(confirm('Cancelar'))
    await wait(300)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(server.asked).not.toContain(CHANGE)
  })

  it.each([
    [409, 'last_admin', 'Tiene que haber otra persona activa de Administración antes de desactivar a esta.'],
    [503, 'database_unavailable', 'No se pudo desactivar el usuario. Intenta de nuevo en unos segundos.'],
  ])('stays open after %i %s', async (status, code, text) => {
    const { server, user } = await openDeactivate()
    server.fails(CHANGE, status, code)
    await user.click(confirm('Desactivar usuario'))
    await saved()
    expect(dialog().getByRole('alert')).toHaveTextContent(text)
  })

  it('gives the access back without asking', async () => {
    const { server, user } = await openUsers()
    server.fails('PATCH /api/users/4')
    await user.click(button('Reactivar a Pedro Lima'))
    await answered()
    expect(main().getByRole('alert')).toHaveTextContent('No se pudo reactivar a Pedro Lima.')

    server.gives('PATCH /api/users/4', { ...pedro, active: true })
    server.gives(LIST, [ana(), { ...pedro, active: true }])
    await user.click(button('Reactivar a Pedro Lima'))
    await answered()
    expect(server.sentTo('PATCH /api/users/4')).toEqual({ active: true })
    expect(rowsOf('Usuarios')[1]).toContain('Activo')
    expect(main().queryByRole('alert')).not.toBeInTheDocument()
  })
})
