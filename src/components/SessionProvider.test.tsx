import { act, fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FakeSocket } from '@/test/FakeSocket'
import { KEY } from '@/test/FakeServer'
import { luis, punch, user as ana } from '@/test/data'
import { answered, heading, logIn, main, openApp, openConnectedApp, rowsOf, section, wait } from '@/test/openApp'

const IDLE = 'La sesión se cerró porque no se usó durante 15 minutos.'
const ENDED = 'Tu sesión terminó. Inicia sesión de nuevo.'
const MINUTE = 60_000

const username = () => screen.getByLabelText('Usuario')

describe('what is shown', () => {
  it('is only the warning until the server answers, and then the login by itself', async () => {
    const { server } = openApp()
    expect(main().getByText('Conectando…')).toBeInTheDocument()
    await server.stops()
    expect(main().getByText('Servidor: Sin conexión, reintentando…')).toBeInTheDocument()
    expect(main().getByText(/no responde. Revisa que esté iniciado/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Usuario')).not.toBeInTheDocument()
    await wait(1000)
    await server.connect()
    expect(heading('Iniciar sesión')).toBeInTheDocument()
  })

  it('waits for the database too', async () => {
    const { server } = openApp()
    server.fails('GET /api/setup')
    await server.connect('unavailable')
    expect(main().getByText('Base de datos: Sin conexión, reintentando…')).toBeInTheDocument()
    server.gives('GET /api/setup', { needed: true })
    await server.tells('database.changed', { state: 'connected', schemaVersion: 3 })
    expect(heading('Configuración inicial')).toBeInTheDocument()
  })

  it('asks again by itself when only the question about the setup failed', async () => {
    const { server } = openApp()
    server.fails('GET /api/setup', 500, 'internal')
    await server.connect()
    expect(main().getByText('Conectando…')).toBeInTheDocument()
    server.gives('GET /api/setup', { needed: false })
    await wait(5000)
    expect(heading('Iniciar sesión')).toBeInTheDocument()
    const asked = server.timesAsked('GET /api/setup')
    await wait(20_000)
    expect(server.timesAsked('GET /api/setup')).toBe(asked)
  })

  it('says it as something to solve when it does not solve itself', async () => {
    const { server } = openApp()
    server.fails('GET /api/setup')
    await server.connect('too_new')
    expect(main().getByRole('alert')).toHaveTextContent('Base de datos: Creada por una versión más nueva')
  })

  it('is the application, in Marcaciones, after logging in', async () => {
    const { server } = await openConnectedApp({ punches: [punch(1, '14:31')] })
    expect(heading('Marcaciones')).toBeInTheDocument()
    expect(rowsOf('Marcaciones de hoy')).toHaveLength(1)
    expect(server.keys[server.asked.indexOf('GET /api/terminals')]).toBe(`Bearer ${KEY}`)
  })
})

describe('the live channel', () => {
  it('gets the key again after a reconnection, and the data is loaded once', async () => {
    const { server } = await openConnectedApp()
    const before = server.timesAsked('GET /api/terminals')
    await server.stops()
    await wait(1000)
    const sent = vi.spyOn(FakeSocket.latest, 'send')
    await server.connect()
    expect(sent.mock.calls).toEqual([[JSON.stringify({ type: 'session', key: KEY })]])
    expect(server.timesAsked('GET /api/terminals')).toBe(before + 1)
    expect(heading('Marcaciones')).toBeInTheDocument()
  })

  it('an outage of the database does not log anyone out', async () => {
    const { server, user } = await openConnectedApp()
    server.fails('GET /api/terminals')
    await server.tells('database.changed', { state: 'unavailable' })
    await user.click(section('Terminales'))
    expect(heading('Terminales')).toBeInTheDocument()
  })

  it('a session that ended goes to the login, and says it', async () => {
    const { server } = await openConnectedApp()
    await server.tells('session.ended')
    expect(heading('Iniciar sesión')).toBeInTheDocument()
    expect(main().getByRole('status')).toHaveTextContent(ENDED)
    expect(username()).toHaveValue('')
  })

  it('a request that is refused for its session does too', async () => {
    const { server, user } = await openConnectedApp()
    server.fails('GET /api/users', 401, 'session_required')
    await user.click(section('Usuarios'))
    await answered()
    expect(main().getByText(ENDED)).toBeInTheDocument()
  })
})

describe('without use', () => {
  it('closes after 15 minutes, although punches arrive, and hides everything', async () => {
    const { server } = await openConnectedApp({ punches: [punch(1, '14:31')] })
    for (let minutes = 0; minutes < 14; minutes += 1) {
      await wait(MINUTE)
      await server.tells('punches.added', { days: [] })
    }
    expect(heading('Marcaciones')).toBeInTheDocument()
    await wait(MINUTE + 10_000)
    expect(main().getByText(IDLE)).toBeInTheDocument()
    expect(screen.queryByText('14:31')).not.toBeInTheDocument()
    expect(server.asked).toContain('DELETE /api/session')
  })

  it.each(['keyDown', 'pointerDown', 'wheel', 'scroll'] as const)('a %s at 14 minutes keeps it open', async (use) => {
    await openConnectedApp()
    await wait(14 * MINUTE)
    fireEvent[use](main().getByRole('heading', { name: 'Marcaciones' }))
    await wait(14 * MINUTE)
    expect(heading('Marcaciones')).toBeInTheDocument()
    await wait(MINUTE + 10_000)
    expect(main().getByText(IDLE)).toBeInTheDocument()
  })

  it('the click that wakes the PC does not count or do anything else', async () => {
    await openConnectedApp()
    act(() => {
      vi.setSystemTime('2026-12-28T20:00:00Z')
      fireEvent.pointerDown(section('Terminales'))
    })
    expect(main().getByText(IDLE)).toBeInTheDocument()
  })

  it('the same person returns to their section, and anyone else starts in Marcaciones', async () => {
    const { server, user } = await openConnectedApp()
    await user.click(section('Terminales'))
    await wait(16 * MINUTE)
    await logIn(user)
    expect(heading('Terminales')).toBeInTheDocument()

    await wait(16 * MINUTE)
    server.loggedIn = luis()
    await logIn(user)
    expect(heading('Marcaciones')).toBeInTheDocument()
  })

  it('stays while the recovery code is on screen', async () => {
    const { server, user } = openApp()
    server.gives('GET /api/setup', { needed: true })
    server.gives('POST /api/recovery', { key: KEY, user: ana(), recoveryCode: 'K7QF-9XHM-2RTW' })
    server.gives('GET /api/setup', { needed: false })
    await server.connect()
    await user.click(screen.getByText('Olvidé mi contraseña'))
    await user.type(screen.getByLabelText('Código de recuperación'), 'K7QF-9XHM-2RTX')
    await user.type(username(), 'ana.rojas')
    await user.type(screen.getByLabelText('Contraseña nueva'), 'otra clave')
    await user.type(screen.getByLabelText('Repite la contraseña'), 'otra clave{Enter}')
    await answered()
    await wait(20 * MINUTE)
    expect(main().getByText('K7QF-9XHM-2RTW')).toBeInTheDocument()
    await server.tells('session.ended')
    expect(main().getByText('K7QF-9XHM-2RTW')).toBeInTheDocument()
    await user.click(main().getByRole('button', { name: 'Ya lo anoté' }))
    expect(main().getByText(ENDED)).toBeInTheDocument()
  })
})
