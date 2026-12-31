import { act, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { SettingsProblem } from '@/lib/backend'
import type { DatabaseState } from '@/lib/systemStatus'
import { es } from '@/strings/es'
import { FakeSocket } from '@/test/FakeSocket'
import { luis, pendingTerminal, terminal, user as ana } from '@/test/data'
import { heading, openConnectedApp, section, wait } from '@/test/openApp'
import App from './App'

const header = () => within(screen.getByRole('banner'))

describe('sections', () => {
  it('opens in Marcaciones, and the navigation marks it', async () => {
    await openConnectedApp()
    expect(heading('Marcaciones')).toBeInTheDocument()
    expect(section('Marcaciones')).toHaveAttribute('aria-current', 'page')
    expect(section('Terminales')).not.toHaveAttribute('aria-current')
  })

  it('changes with the keyboard', async () => {
    const { user } = await openConnectedApp()
    section('Marcaciones').focus()
    await user.tab()
    expect(section('Terminales')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(heading('Terminales')).toBeInTheDocument()
    expect(section('Terminales')).toHaveAttribute('aria-current', 'page')
    expect(screen.queryByRole('heading', { name: 'Marcaciones' })).not.toBeInTheDocument()
  })

  it('shows its name when only the icon fits', async () => {
    await openConnectedApp()
    for (const name of ['Marcaciones', 'Terminales', 'Usuarios', 'Historial', 'Ajustes', 'Estado del sistema']) {
      expect(section(name)).toHaveAttribute('title', name)
    }
  })

  it('says how many terminals are pending, from any section', async () => {
    const { server } = await openConnectedApp()
    expect(section('Terminales')).toBeInTheDocument()
    await server.tells('terminal.changed', pendingTerminal())
    expect(section('Terminales, 1 pendiente')).toBeInTheDocument()
    await server.tells('terminal.changed', pendingTerminal({ id: 3 }))
    expect(section('Terminales, 2 pendientes')).toBeInTheDocument()
    await server.tells('terminal.changed', terminal({ id: 2, name: 'Oficina' }))
    await server.tells('terminal.changed', pendingTerminal({ id: 3, status: 'blocked' }))
    expect(section('Terminales')).toHaveTextContent(/^Terminales$/)
  })

  it.each(['hr', 'read_only'] as const)('has only the ones that %s may open, without the pending terminals', async (role) => {
    await openConnectedApp({ as: luis({ role }), terminals: [pendingTerminal()] })
    const menu = within(screen.getByRole('navigation', { name: 'Secciones' }))
    const names = menu.getAllByRole('button').map((button) => button.textContent)
    expect(names).toEqual(['Marcaciones', 'Terminales', 'Estado del sistema'])
  })

  it('follow a new role while the window is open', async () => {
    const { server, user } = await openConnectedApp({ terminals: [pendingTerminal()] })
    server.gives('GET /api/users', [])
    await user.click(section('Usuarios'))
    await server.tells('session.changed', ana({ role: 'hr' }))
    expect(heading('Marcaciones')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Usuarios' })).not.toBeInTheDocument()
    expect(section('Terminales')).toHaveTextContent(/^Terminales$/)
    await server.tells('session.changed', ana())
    expect(section('Usuarios')).toBeInTheDocument()
    expect(heading('Marcaciones')).toBeInTheDocument()
  })

  it('says in every section whether the server answers', async () => {
    const { server, user } = await openConnectedApp()
    await user.click(section('Terminales'))
    expect(header().getByText('Conectado')).toBeInTheDocument()
    await server.stops()
    expect(header().getByText('Sin conexión, reintentando…')).toBeInTheDocument()
  })
})

const row = (name: string) => within(screen.getByText(name).closest('li')!)
const server = () => row('Servidor')
const database = () => row('Base de datos')

describe('system status', () => {
  async function openStatus(state: DatabaseState = 'connected') {
    const app = await openConnectedApp()
    await app.user.click(section('Estado del sistema'))
    if (state !== 'connected') await app.server.tells('database.changed', { state })
    return app
  }

  it('says that the server stopped', async () => {
    const app = await openStatus()
    await app.server.stops()
    expect(server().getByText('Sin conexión, reintentando…')).toBeInTheDocument()
    expect(server().getByText(/no responde. Revisa que esté iniciado/)).toBeInTheDocument()
    expect(database().getByText('Desconocido')).toBeInTheDocument()
  })

  it('shows both as connected, with nothing to solve', async () => {
    await openStatus()
    expect(server().getByText('Conectado')).toBeInTheDocument()
    expect(server().getByText('Versión 0.1.0')).toBeInTheDocument()
    expect(database().getByText('Conectada')).toBeInTheDocument()
    expect(screen.queryByText(/Revisa/)).not.toBeInTheDocument()
  })

  it('is right when it is opened late', async () => {
    const { user } = await openConnectedApp()
    await user.click(section('Estado del sistema'))
    expect(server().getByText('Conectado')).toBeInTheDocument()
    expect(database().getByText('Conectada')).toBeInTheDocument()
  })

  it.each(['connecting', 'unavailable', 'too_new', 'migration_failed'] as const)('explains the state %s', async (state) => {
    await openStatus(state)
    expect(database().getByText(es.databaseStates[state].text)).toBeInTheDocument()
    expect(database().getByText(es.databaseStates[state].help)).toBeInTheDocument()
  })

  it('shows a change of the database by itself', async () => {
    const app = await openStatus('connected')
    await app.server.tells('database.changed', { state: 'unavailable' })
    expect(database().getByText('Sin conexión, reintentando…')).toBeInTheDocument()
    expect(server().getByText('Conectado')).toBeInTheDocument()
    await app.server.tells('database.changed', { state: 'connected', schemaVersion: 2 })
    expect(database().getByText('Conectada')).toBeInTheDocument()
  })

  it('asks for the status again when it reconnects', async () => {
    const app = await openStatus('connected')
    app.server.gives('GET /api/health', { version: '0.1.0', database: { state: 'unavailable' } })
    await app.server.stops()
    await wait(1000)
    await act(async () => FakeSocket.latest.open())
    expect(app.server.asked).toContain('GET /api/health')
    expect(database().getByText('Sin conexión, reintentando…')).toBeInTheDocument()
  })

  it('does not replace a newer event with an older answer', async () => {
    const app = await openStatus('connected')
    await act(async () => {
      FakeSocket.latest.receive('resync')
      FakeSocket.latest.receive('database.changed', { state: 'unavailable' })
    })
    expect(app.server.asked).toContain('GET /api/health')
    expect(database().getByText('Sin conexión, reintentando…')).toBeInTheDocument()
  })
})

describe('settings that cannot be used', () => {
  it.each(['damaged', 'invalid_address', 'other_pc'] satisfies SettingsProblem[])('explains %s', (problem) => {
    FakeSocket.install()
    render(<App backend={{ kind: 'settingsError', failure: { file: '/home/ana/settings.json', problem } }} />)
    expect(screen.getByText('/home/ana/settings.json')).toBeInTheDocument()
    expect(screen.getByText(es.settingsError.problems[problem])).toBeInTheDocument()
    expect(FakeSocket.all).toHaveLength(0)
  })
})
