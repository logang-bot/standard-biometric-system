import { act, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SettingsProblem } from '@/lib/backend'
import type { DatabaseState } from '@/lib/systemStatus'
import { es } from '@/strings/es'
import { FakeSocket } from '@/test/FakeSocket'
import App from './App'

const health = (state: DatabaseState) => ({ version: '0.1.0', database: { state } })

const row = (name: string) => within(screen.getByText(name).closest('li')!)
const server = () => row('Servidor')
const database = () => row('Base de datos')

function openApp() {
  render(<App backend={{ kind: 'ready', baseUrl: 'http://127.0.0.1:8080' }} />)
}

function connectWith(state: DatabaseState) {
  act(() => {
    FakeSocket.latest.open()
    FakeSocket.latest.receive('hello', health(state))
  })
}

beforeEach(() => {
  FakeSocket.install()
  vi.useFakeTimers()
})

describe('system status', () => {
  it('opens without a server', () => {
    openApp()
    expect(server().getByText('Conectando…')).toBeInTheDocument()
    act(() => FakeSocket.latest.drop())
    expect(server().getByText('Sin conexión, reintentando…')).toBeInTheDocument()
    expect(server().getByText(/no responde. Revisa que esté iniciado/)).toBeInTheDocument()
    expect(database().getByText('Desconocido')).toBeInTheDocument()
  })

  it('shows both as connected, with nothing to solve', () => {
    openApp()
    connectWith('connected')
    expect(server().getByText('Conectado')).toBeInTheDocument()
    expect(server().getByText('Versión 0.1.0')).toBeInTheDocument()
    expect(database().getByText('Conectada')).toBeInTheDocument()
    expect(within(screen.getByRole('banner')).getByText('Conectado')).toBeInTheDocument()
    expect(screen.queryByText(/Revisa/)).not.toBeInTheDocument()
  })

  it.each(['connecting', 'unavailable', 'too_new', 'migration_failed'] as const)('explains the state %s', (state) => {
    openApp()
    connectWith(state)
    expect(database().getByText(es.databaseStates[state].text)).toBeInTheDocument()
    expect(database().getByText(es.databaseStates[state].help)).toBeInTheDocument()
  })

  it('shows a change of the database by itself', () => {
    openApp()
    connectWith('connected')
    act(() => FakeSocket.latest.receive('database.changed', { state: 'unavailable' }))
    expect(database().getByText('Sin conexión, reintentando…')).toBeInTheDocument()
    expect(server().getByText('Conectado')).toBeInTheDocument()
    act(() => FakeSocket.latest.receive('database.changed', { state: 'connected', schemaVersion: 1 }))
    expect(database().getByText('Conectada')).toBeInTheDocument()
  })
})

describe('after missing something', () => {
  function serverAnswers(state: DatabaseState) {
    const fetch = vi.fn(() => Promise.resolve(new Response(JSON.stringify(health(state)))))
    vi.stubGlobal('fetch', fetch)
    return fetch
  }

  it('asks for the status again when it reconnects', async () => {
    const fetch = serverAnswers('unavailable')
    openApp()
    connectWith('connected')
    act(() => FakeSocket.latest.drop())
    act(() => vi.advanceTimersByTime(1000))
    await act(async () => {
      FakeSocket.latest.open()
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(fetch).toHaveBeenCalledWith('http://127.0.0.1:8080/api/health')
    expect(database().getByText('Sin conexión, reintentando…')).toBeInTheDocument()
  })

  it('does not replace a newer event with an older answer', async () => {
    serverAnswers('connected')
    openApp()
    connectWith('connected')
    await act(async () => {
      FakeSocket.latest.receive('resync')
      FakeSocket.latest.receive('database.changed', { state: 'unavailable' })
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(database().getByText('Sin conexión, reintentando…')).toBeInTheDocument()
  })
})

describe('settings that cannot be used', () => {
  it.each(['damaged', 'invalid_address', 'other_pc'] satisfies SettingsProblem[])('explains %s', (problem) => {
    render(<App backend={{ kind: 'settingsError', failure: { file: '/home/ana/settings.json', problem } }} />)
    expect(screen.getByText('/home/ana/settings.json')).toBeInTheDocument()
    expect(screen.getByText(es.settingsError.problems[problem])).toBeInTheDocument()
    expect(FakeSocket.all).toHaveLength(0)
  })
})
