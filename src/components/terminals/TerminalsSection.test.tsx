import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { failure } from '@/test/FakeServer'
import { luis, pendingTerminal, terminal } from '@/test/data'
import { answered, dialog, logIn, main, openApp, openConnectedApp, rowsOf, section, wait } from '@/test/openApp'

const TABLE = 'Terminales'
const APPROVE = 'POST /api/terminals/2/approve'
const BLOCK = 'POST /api/terminals/1/block'

const nameField = () => dialog().getByRole('textbox', { name: 'Nombre del terminal' })

async function openTerminals(terminals = [pendingTerminal(), terminal()]) {
  const app = await openConnectedApp({ terminals })
  await app.user.click(section(/^Terminales/))
  return app
}

describe('the list', () => {
  it('has every terminal with its state in words, the pending ones first', async () => {
    const yesterday = { connected: false, lastContactAt: '2026-12-27T22:40:00Z' }
    const today = { connected: false, lastContactAt: '2026-12-28T18:05:00Z' }
    await openTerminals([
      terminal({ id: 5, serialNumber: 'D', name: 'Almacén', status: 'blocked', ...today }),
      terminal({ id: 4, serialNumber: 'C', name: 'Puerta trasera', ...today }),
      terminal({ id: 3, serialNumber: 'B', name: 'Oficina', ...yesterday }),
      terminal({ serialNumber: 'A' }),
      pendingTerminal({ serialNumber: 'E', lastContactAt: '2026-12-28T18:35:52Z' }),
    ])
    expect(rowsOf(TABLE)).toEqual([
      ['Sin nombre', 'E', 'Pendiente', 'hace 8 s', 'AprobarBloquear'],
      ['Entrada principal', 'A', 'AprobadoConectado', 'hace 12 s', 'Bloquear'],
      ['Oficina', 'B', 'AprobadoSin conexión desde el domingo 27 de diciembre a las 18:40', 'hace 19 h', 'Bloquear'],
      ['Puerta trasera', 'C', 'AprobadoSin conexión desde las 14:05', 'hace 31 min', 'Bloquear'],
      ['Almacén', 'D', 'Bloqueado', 'hace 31 min', 'Aprobar'],
    ])
  })

  it('shows a new terminal and each change by itself', async () => {
    const { server } = await openTerminals([terminal()])
    await server.tells('terminal.changed', pendingTerminal())
    expect(rowsOf(TABLE)[0]).toContain('Pendiente')
    await server.tells('terminal.changed', terminal({ connected: false, lastContactAt: '2026-12-28T18:30:00Z' }))
    expect(rowsOf(TABLE)[1]).toContain('AprobadoSin conexión desde las 14:30')
  })

  it('does not know how they are while the server is stopped', async () => {
    const { server } = await openTerminals([terminal()])
    await server.stops()
    expect(rowsOf(TABLE)[0]).toEqual(['Entrada principal', 'CQZ7224560183', 'AprobadoDesconocido', 'a las 14:35', 'Bloquear'])
  })
})

describe('without a list', () => {
  it('says how to connect the first one', async () => {
    await openTerminals([])
    expect(main().getByRole('heading', { name: 'Todavía no hay ningún terminal' })).toBeInTheDocument()
    expect(main().getByText(/configuración del servidor/)).toHaveTextContent('8081. Aparecerá aquí para que lo apruebes.')
  })

  it('is quiet while it loads', async () => {
    const { server, user } = openApp()
    server.handles('GET /api/terminals', () => new Promise(() => {}))
    await server.connect()
    await logIn(user)
    await user.click(section('Terminales'))
    expect(main().getByText('Cargando terminales…')).toBeInTheDocument()
  })

  it('says when they could not be loaded, and tries again', async () => {
    const { server, user } = openApp()
    server.fails('GET /api/terminals', 500, 'internal')
    await server.connect()
    await logIn(user)
    await user.click(section('Terminales'))
    expect(main().getByRole('alert')).toHaveTextContent('No se pudieron cargar los terminalesIntenta de nuevo')
    server.gives('GET /api/terminals', [terminal()])
    await user.click(main().getByRole('button', { name: 'Reintentar' }))
    await answered()
    expect(rowsOf(TABLE)).toHaveLength(1)
    expect(main().queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('approving', () => {
  async function openDialog() {
    const app = await openTerminals()
    await app.user.click(main().getByRole('button', { name: 'Aprobar CQZ7224560417' }))
    return app
  }

  it('shows the serial number and starts in the name', async () => {
    await openDialog()
    expect(screen.getByRole('dialog', { name: 'Aprobar terminal' })).toHaveTextContent('CQZ7224560417')
    expect(nameField()).toHaveFocus()
    expect(nameField()).toHaveValue('')
  })

  it('approves with the name, and closes', async () => {
    const { server, user } = await openDialog()
    let sent: unknown
    server.handles(APPROVE, (body) => {
      sent = body
      return { status: 200, body: terminal({ id: 2, serialNumber: 'CQZ7224560417', name: 'Oficina' }) }
    })
    await user.type(nameField(), 'Oficina{Enter}')
    await wait(300)
    expect(sent).toEqual({ name: 'Oficina' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(rowsOf(TABLE)[1]).toEqual(['Oficina', 'CQZ7224560417', 'AprobadoConectado', 'hace 12 s', 'Bloquear'])
    expect(section('Terminales')).toHaveTextContent(/^Terminales$/)
  })

  it('asks for a name before sending anything', async () => {
    const { server, user } = await openDialog()
    await user.type(nameField(), '   ')
    await user.click(dialog().getByRole('button', { name: 'Aprobar terminal' }))
    expect(nameField()).toBeInvalid()
    expect(nameField()).toHaveAccessibleDescription('Escribe un nombre para reconocerlo.')
    expect(nameField()).toHaveFocus()
    expect(server.timesAsked(APPROVE)).toBe(0)
    await user.type(nameField(), 'O')
    expect(nameField()).toBeValid()
  })

  it('says that the name is used, and keeps what was written', async () => {
    const { server, user } = await openDialog()
    server.fails(APPROVE, 409, 'name_taken')
    await user.type(nameField(), 'entrada principal{Enter}')
    await answered()
    expect(nameField()).toHaveAccessibleDescription('Ya hay un terminal aprobado con ese nombre.')
    expect(nameField()).toHaveValue('entrada principal')
  })

  it('says that it could not be saved, and lets try again', async () => {
    const { server, user } = await openDialog()
    server.fails(APPROVE)
    await user.type(nameField(), 'Oficina{Enter}')
    await answered()
    expect(dialog().getByRole('alert')).toHaveTextContent('No se pudo aprobar el terminal.')
    expect(nameField()).toHaveValue('Oficina')
    expect(dialog().getByRole('button', { name: 'Aprobar terminal' })).toBeEnabled()
  })

  it('cannot be sent twice', async () => {
    const { server, user } = await openDialog()
    server.handles(APPROVE, () => new Promise(() => {}))
    await user.type(nameField(), 'Oficina{Enter}')
    expect(dialog().getByRole('button', { name: 'Aprobando…' })).toBeDisabled()
    await user.type(nameField(), '{Enter}')
    expect(server.timesAsked(APPROVE)).toBe(1)
  })

  it('when it had already changed, says so above the current list', async () => {
    const { server, user } = await openDialog()
    server.handles(APPROVE, () => failure(409, 'terminal_status_changed'))
    server.gives('GET /api/terminals', [terminal(), pendingTerminal({ status: 'blocked' })])
    await user.type(nameField(), 'Oficina{Enter}')
    await wait(300)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(main().getByText('El estado de este terminal ya había cambiado. Esta es la lista actual.')).toBeInTheDocument()
    expect(rowsOf(TABLE)[1]).toContain('Bloqueado')
  })

  it('a blocked one keeps its earlier name', async () => {
    const { user } = await openTerminals([terminal({ status: 'blocked', name: 'Almacén' })])
    await user.click(main().getByRole('button', { name: 'Aprobar Almacén' }))
    expect(nameField()).toHaveValue('Almacén')
  })

  it.each(['{Escape}', 'Cancelar'])('closes with %s and gives the focus back', async (how) => {
    const { user } = await openDialog()
    if (how === 'Cancelar') await user.click(dialog().getByRole('button', { name: how }))
    else await user.keyboard(how)
    await wait(300)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(main().getByRole('button', { name: 'Aprobar CQZ7224560417' })).toHaveFocus()
  })
})

describe('blocking', () => {
  async function openDialog() {
    const app = await openTerminals()
    await app.user.click(main().getByRole('button', { name: 'Bloquear Entrada principal' }))
    return app
  }

  it('says what will happen, and blocks after confirming', async () => {
    const { server, user } = await openDialog()
    expect(screen.getByRole('dialog', { name: '¿Bloquear «Entrada principal»?' })).toHaveTextContent('se conservan')
    server.gives(BLOCK, terminal({ status: 'blocked', connected: false }))
    await user.click(dialog().getByRole('button', { name: 'Bloquear terminal' }))
    await answered()
    await wait(300)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(rowsOf(TABLE)[1]).toContain('Bloqueado')
    expect(screen.getByRole('heading', { name: 'Terminales' })).toHaveFocus()
  })

  it('names a pending one by its serial number', async () => {
    const { user } = await openTerminals()
    await user.click(main().getByRole('button', { name: 'Bloquear CQZ7224560417' }))
    expect(screen.getByRole('dialog', { name: '¿Bloquear «CQZ7224560417»?' })).toBeInTheDocument()
  })

  it('changes nothing when it is cancelled', async () => {
    const { server, user } = await openDialog()
    await user.click(dialog().getByRole('button', { name: 'Cancelar' }))
    await wait(300)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(server.timesAsked(BLOCK)).toBe(0)
  })

  it('stays open when it could not be saved', async () => {
    const { server, user } = await openDialog()
    server.fails(BLOCK)
    await user.click(dialog().getByRole('button', { name: 'Bloquear terminal' }))
    await answered()
    expect(dialog().getByRole('alert')).toHaveTextContent('No se pudo bloquear el terminal.')
  })
})

describe('without being an admin', () => {
  it.each(['hr', 'read_only'] as const)('%s sees them without buttons, and that an admin has to approve', async (role) => {
    const { user } = await openConnectedApp({ as: luis({ role }), terminals: [pendingTerminal(), terminal()] })
    await user.click(section('Terminales'))
    expect(rowsOf(TABLE)).toEqual([
      ['Sin nombre', 'CQZ7224560417', 'Pendiente', 'hace 12 s'],
      ['Entrada principal', 'CQZ7224560183', 'AprobadoConectado', 'hace 12 s'],
    ])
    expect(main().queryByRole('button')).not.toBeInTheDocument()
    expect(main().getByText('Hay un terminal pendiente').parentElement).toHaveTextContent(
      'Alguien de Administración tiene que aprobarlo para que sus marcaciones se guarden.',
    )
  })

  it('says nothing about approving when none is pending', async () => {
    const { user } = await openConnectedApp({ as: luis() })
    await user.click(section('Terminales'))
    expect(main().queryByText(/pendiente/)).not.toBeInTheDocument()
  })
})
