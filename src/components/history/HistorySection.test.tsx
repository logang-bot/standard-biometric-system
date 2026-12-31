import { expect, it } from 'vitest'
import { entry } from '@/test/data'
import { answered, main, openConnectedApp, rowsOf, section } from '@/test/openApp'

const NEWEST = 'GET /api/activity'

const button = (name: string) => main().getByRole('button', { name })
const ids = (from: number, to: number) => Array.from({ length: from - to + 1 }, (_, position) => entry(from - position))

async function openHistory(entries = [entry(1)], hasEarlier = false) {
  const app = await openConnectedApp()
  app.server.gives(NEWEST, { entries, hasEarlier })
  await app.user.click(section('Historial'))
  await answered()
  return app
}

it('says who did what, when, and the values before and after', async () => {
  const approved = {
    happenedAt: '2026-12-28T18:36:00Z',
    action: 'terminal_approved',
    subject: 'Entrada principal',
    before: { status: 'pending', name: null },
    after: { status: 'approved', name: 'Entrada principal' },
  }
  const edited = {
    happenedAt: '2025-12-31T21:44:00Z',
    action: 'user_edited',
    subject: 'Pedro Lima',
    before: { name: 'Pedro L.', role: 'hr' },
    after: { name: 'Pedro Lima', role: 'read_only' },
  }
  const changed = { userName: 'Luis Vargas', username: 'luis.vargas', action: 'password_changed', before: null, after: null }
  await openHistory([entry(3, approved), entry(2, changed), entry(1, edited)])
  expect(rowsOf('Historial')).toEqual([
    [
      '14:36lunes 28 de diciembre',
      'Ana Rojasana.rojas',
      'Aprobó el terminal «Entrada principal»',
      'Estado: Pendiente → Aprobado',
    ],
    ['09:02lunes 28 de diciembre', 'Luis Vargasluis.vargas', 'Cambió su contraseña', ''],
    [
      '17:44miércoles 31 de diciembre de 2025',
      'Ana Rojasana.rojas',
      'Editó a Pedro Lima',
      'Nombre: Pedro L. → Pedro LimaRol: Recursos Humanos → Solo lectura',
    ],
  ])
  expect(main().queryByRole('button')).not.toBeInTheDocument()
})

it('brings earlier ones from the last one on screen, until there are none', async () => {
  const { server, user } = await openHistory(ids(120, 71), true)
  server.gives(`${NEWEST}?before=71`, { entries: ids(70, 21), hasEarlier: true })
  server.gives(`${NEWEST}?before=21`, { entries: ids(20, 1), hasEarlier: false })
  await user.click(button('Ver cambios anteriores'))
  await answered()
  expect(rowsOf('Historial')).toHaveLength(100)
  await user.click(button('Ver cambios anteriores'))
  await answered()
  expect(rowsOf('Historial')).toHaveLength(120)
  expect(main().getByText('No hay cambios anteriores.')).toBeInTheDocument()
  expect(main().queryByRole('button')).not.toBeInTheDocument()
})

it('is quiet while it loads', async () => {
  const { server, user } = await openConnectedApp()
  server.handles(NEWEST, () => new Promise(() => {}))
  await user.click(section('Historial'))
  expect(main().getByText('Cargando historial…')).toBeInTheDocument()
})

it('says that it could not be loaded, and tries again', async () => {
  const { server, user } = await openConnectedApp()
  server.fails(NEWEST)
  await user.click(section('Historial'))
  await answered()
  expect(main().getByRole('alert')).toHaveTextContent('No se pudo cargar el historialIntenta de nuevo en unos segundos.')
  server.gives(NEWEST, { entries: [entry(1)], hasEarlier: false })
  await user.click(button('Reintentar'))
  await answered()
  expect(rowsOf('Historial')).toHaveLength(1)
  expect(main().queryByRole('alert')).not.toBeInTheDocument()
})

it('keeps what it had when the earlier ones fail, and retries those', async () => {
  const { server, user } = await openHistory(ids(60, 11), true)
  server.fails(`${NEWEST}?before=11`)
  await user.click(button('Ver cambios anteriores'))
  await answered()
  expect(main().getByRole('alert')).toBeInTheDocument()
  expect(rowsOf('Historial')).toHaveLength(50)
  server.gives(`${NEWEST}?before=11`, { entries: ids(10, 1), hasEarlier: false })
  await user.click(button('Reintentar'))
  await answered()
  expect(rowsOf('Historial')).toHaveLength(60)
})

it('after a reconnection adds the newest ones and keeps the earlier ones', async () => {
  const { server, user } = await openHistory(ids(60, 11), true)
  server.gives(`${NEWEST}?before=11`, { entries: ids(10, 1), hasEarlier: false })
  await user.click(button('Ver cambios anteriores'))
  await answered()
  server.gives(NEWEST, { entries: ids(61, 12), hasEarlier: true })
  await server.tells('resync')
  await answered()
  expect(rowsOf('Historial')).toHaveLength(61)
  expect(main().getByText('No hay cambios anteriores.')).toBeInTheDocument()
})
