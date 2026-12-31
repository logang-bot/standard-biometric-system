import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { luis, pendingTerminal, punch, terminal } from '@/test/data'
import { answered, main, openConnectedApp, rowsOf, section, wait } from '@/test/openApp'

const TODAY = 'Marcaciones de hoy'
const EARLIER = 'Ver marcaciones anteriores'

const button = (name: string) => main().getByRole('button', { name })
const today = (...punches: ReturnType<typeof punch>[]) => ({ day: '2026-12-28', punches })
const saturday = { day: '2026-12-26', punches: [punch(2, '2026-12-26T12:30:00', { kind: 'exit' })] }

describe('the list of today', () => {
  it('has the date, how many there are, and each punch with its data', async () => {
    const face = punch(8, '14:31', { employeeNumber: '0008', method: 'face' })
    const unknown = punch(7, '08:05', { kind: 'other', method: 'other', terminalName: 'Puerta trasera' })
    await openConnectedApp({ punches: [face, unknown] })
    expect(main().getByRole('heading', { name: 'Lunes 28 de diciembre' })).toBeInTheDocument()
    expect(main().getByText('Hoy')).toBeInTheDocument()
    expect(main().getByText('2').parentElement).toHaveTextContent('2 marcaciones')
    expect(rowsOf(TODAY)).toEqual([
      ['14:31', '0008', 'Entrada', 'Rostro', 'Entrada principal'],
      ['08:05', '17', 'Otro', 'Otro', 'Puerta trasera'],
    ])
    expect(main().queryByText('Nueva')).not.toBeInTheDocument()
  })

  it('marks a punch that arrives, for a few seconds', async () => {
    const { server } = await openConnectedApp({ punches: [punch(1, '14:31')] })
    server.gives('GET /api/punches?day=2026-12-28', today(punch(2, '14:36'), punch(1, '14:31')))
    await server.tells('punches.added', { days: ['2026-12-28'] })
    expect(rowsOf(TODAY).map(([time]) => time)).toEqual(['14:36Nueva', '14:31'])
    expect(main().getByText('2').parentElement).toHaveTextContent('2 marcaciones')
    await wait(4000)
    expect(rowsOf(TODAY).map(([time]) => time)).toEqual(['14:36', '14:31'])
  })

  it('only the row of a new punch moves on an update', async () => {
    const { server } = await openConnectedApp({ punches: [punch(1, '14:31')] })
    const rows = () => main().getAllByRole('row').slice(1)
    const [known] = rows()
    expect(known).toHaveClass('rising')
    server.gives('GET /api/punches?day=2026-12-28', today(punch(2, '14:36'), punch(1, '14:31')))
    await server.tells('punches.added', { days: ['2026-12-28'] })
    expect(rows()[0]).toHaveClass('arriving')
    expect(rows()[1]).toBe(known)
    expect(known).not.toHaveClass('arriving')
  })

  it('a punch that was already there changes nothing', async () => {
    const { server } = await openConnectedApp({ punches: [punch(1, '14:31')] })
    server.gives('GET /api/punches?day=2026-12-28', today(punch(1, '14:31')))
    await server.tells('punches.added', { days: ['2026-12-28'] })
    expect(rowsOf(TODAY)).toHaveLength(1)
    expect(main().queryByText('Nueva')).not.toBeInTheDocument()
  })

  it('at midnight today is the new day, and its punches go under the previous one', async () => {
    const { server } = await openConnectedApp({ punches: [punch(1, '14:31')], now: '2026-12-29T03:59:30Z' })
    server.gives('GET /api/punches', { day: '2026-12-29', punches: [] })
    await wait(31_000)
    expect(main().getByRole('heading', { name: 'Martes 29 de diciembre' })).toBeInTheDocument()
    expect(rowsOf('Marcaciones del lunes 28 de diciembre')).toHaveLength(1)
  })
})

describe('earlier punches', () => {
  it('come one day at a time, until there are none', async () => {
    const { server, user } = await openConnectedApp({ punches: [punch(9, '08:33')] })
    server.gives('GET /api/punches?before=2026-12-28', saturday)
    server.gives('GET /api/punches?before=2026-12-26', { day: null, punches: [] })
    await user.click(button(EARLIER))
    await answered()
    expect(main().getByRole('heading', { name: 'Sábado 26 de diciembre' })).toBeInTheDocument()
    expect(main().getByText('1 marcación')).toBeInTheDocument()
    expect(rowsOf('Marcaciones del sábado 26 de diciembre')[0]).toContain('Salida')

    await user.click(button(EARLIER))
    await answered()
    expect(main().getByText('No hay marcaciones anteriores.')).toBeInTheDocument()
    expect(main().queryByRole('button', { name: EARLIER })).not.toBeInTheDocument()
  })

  it('can also be brought when there are none today', async () => {
    const { server, user } = await openConnectedApp()
    server.gives('GET /api/punches?before=2026-12-28', saturday)
    await user.click(button(EARLIER))
    await answered()
    expect(main().getByRole('heading', { name: 'Sábado 26 de diciembre' })).toBeInTheDocument()
    expect(main().getByText('Todavía no hay marcaciones hoy')).toBeInTheDocument()
    expect(main().getAllByRole('button', { name: EARLIER })).toHaveLength(1)
  })
})

describe('the terminals', () => {
  it('each one has its own state, and says that punches are missing', async () => {
    const back = terminal({ id: 3, name: 'Puerta trasera', connected: false, lastContactAt: '2026-12-28T18:05:00Z' })
    await openConnectedApp({ terminals: [terminal(), back, pendingTerminal()], punches: [punch(1, '14:31')] })
    const strips = main().getAllByRole('listitem')
    expect(strips).toHaveLength(2)
    expect(strips[0]).toHaveTextContent('Entrada principalConectadoÚltimo contacto hace 12 s')
    expect(strips[1]).toHaveTextContent('Puerta traseraSin conexión desde las 14:05Último contacto hace 31 min')
    expect(strips[1]).toHaveTextContent('Sus marcaciones faltarán hasta que se conecte.')
    await wait(60_000)
    expect(strips[0]).toHaveTextContent('hace 1 min')
  })
})

describe('without a list', () => {
  it('says how to connect the first terminal', async () => {
    await openConnectedApp({ terminals: [] })
    expect(main().getByRole('heading', { name: 'Todavía no hay ningún terminal' })).toBeInTheDocument()
    expect(main().getByText(/configuración del servidor \(ADMS\)/)).toHaveTextContent('el puerto 8081.')
    expect(main().queryByText('Hoy')).not.toBeInTheDocument()
  })

  it('takes to the terminal that is waiting for approval', async () => {
    const { user } = await openConnectedApp({ terminals: [pendingTerminal()] })
    expect(main().getByText('Hay un terminal pendiente')).toBeInTheDocument()
    await user.click(button('Ver terminales'))
    expect(screen.getByRole('heading', { name: 'Terminales' })).toBeInTheDocument()
    expect(section(/Terminales/)).toHaveAttribute('aria-current', 'page')
  })

  it.each(['hr', 'read_only'] as const)('tells %s that an admin has to approve it, without a button', async (role) => {
    await openConnectedApp({ as: luis({ role }), terminals: [pendingTerminal()] })
    expect(main().getByText('Hay un terminal pendiente').parentElement).toHaveTextContent(
      'Sus marcaciones no se guardan hasta que alguien de Administración lo apruebe.',
    )
    expect(main().queryByRole('button')).not.toBeInTheDocument()
  })

  it('says that nobody has clocked in yet', async () => {
    await openConnectedApp()
    expect(main().getByText('Todavía no hay marcaciones hoy')).toBeInTheDocument()
    expect(main().getByText('Aparecen aquí apenas alguien marca en el terminal.')).toBeInTheDocument()
    expect(main().getByText('0').parentElement).toHaveTextContent('0 marcaciones')
  })

  it('does not promise punches when every terminal is blocked', async () => {
    await openConnectedApp({ terminals: [terminal({ status: 'blocked', connected: false })] })
    expect(main().getByText('Todavía no hay marcaciones hoy')).toBeInTheDocument()
    expect(main().queryByText(/Aparecen aquí/)).not.toBeInTheDocument()
  })
})

describe('problems', () => {
  /** Another section is open, so that the test decides when this one loads. */
  async function openFromElsewhere() {
    const app = await openConnectedApp()
    await app.user.click(section('Estado del sistema'))
    return app
  }

  it('is quiet while it loads', async () => {
    const { server, user } = await openFromElsewhere()
    server.handles('GET /api/punches', () => new Promise(() => {}))
    await user.click(section('Marcaciones'))
    expect(main().getByText('Cargando marcaciones…')).toBeInTheDocument()
  })

  it('says that they could not be loaded, and tries again', async () => {
    const { server, user } = await openFromElsewhere()
    server.fails('GET /api/punches')
    await user.click(section('Marcaciones'))
    await answered()
    expect(main().getByRole('alert')).toHaveTextContent('No se pudieron cargar las marcacionesNo se perdió ninguna.')
    server.gives('GET /api/punches', today(punch(1, '14:31')))
    await user.click(button('Reintentar'))
    await answered()
    expect(rowsOf(TODAY)).toHaveLength(1)
    expect(main().queryByRole('alert')).not.toBeInTheDocument()
  })

  it('also when the server does not answer at all', async () => {
    const { server, user } = await openFromElsewhere()
    await server.stops()
    await user.click(section('Marcaciones'))
    expect(main().getByRole('alert')).toHaveTextContent('No se pudieron cargar las marcaciones')
  })

  it('also when it opens without a database, and loads them when it returns', async () => {
    const { server, user } = await openFromElsewhere()
    server.fails('GET /api/punches')
    await server.tells('database.changed', { state: 'unavailable' })
    await user.click(section('Marcaciones'))
    await answered()
    expect(main().getByRole('alert')).toHaveTextContent('No se pudieron cargar las marcaciones')

    server.gives('GET /api/punches', today(punch(1, '14:31')))
    await server.tells('database.changed', { state: 'connected', schemaVersion: 2 })
    await answered()
    expect(rowsOf(TODAY)).toHaveLength(1)
    expect(main().queryByRole('alert')).not.toBeInTheDocument()
  })

  it('keeps the list with a warning while the server is stopped, and recovers by itself', async () => {
    const { server } = await openConnectedApp({ punches: [punch(1, '14:31')] })
    await server.stops()
    const warning = 'Puede que falten las marcaciones más recientes'
    expect(main().getByText(warning)).toBeInTheDocument()
    expect(rowsOf(TODAY)).toHaveLength(1)
    expect(main().getAllByRole('listitem')[0]).toHaveTextContent('DesconocidoÚltimo contacto a las 14:35')

    server.gives('GET /api/punches', today(punch(3, '14:40'), punch(2, '14:38'), punch(1, '14:31')))
    await wait(1000)
    await server.connect()
    expect(rowsOf(TODAY).map(([time]) => time)).toEqual(['14:40Nueva', '14:38Nueva', '14:31'])
    expect(main().queryByText(warning)).not.toBeInTheDocument()
  })

  it('warns too when it is the database that stopped', async () => {
    const { server } = await openConnectedApp({ punches: [punch(1, '14:31')] })
    await server.tells('database.changed', { state: 'unavailable' })
    expect(main().getByText('Puede que falten las marcaciones más recientes')).toBeInTheDocument()
  })
})
