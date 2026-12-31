import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { SimulatedTerminal } from './SimulatedTerminal.mjs'

const ATTLOG = 'POST /iclock/cdata?SN=SIM0001&table=ATTLOG&Stamp=9999'

/** A server that answers what the test says, and remembers what it got. */
async function serverThatAnswers(t, answer) {
  const received = []
  const server = createServer(async (request, response) => {
    const body = (await request.toArray()).join('')
    received.push({ message: `${request.method} ${request.url}`, body })
    const [status, text] = fake.answer(`${request.method} ${request.url}`)
    response.writeHead(status).end(text)
  }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const fake = { answer, received, address: `http://127.0.0.1:${server.address().port}` }
  return fake
}

const accepts = (message) => [200, message.startsWith('POST') ? 'OK: 1' : 'OK']
const uploads = ({ received }) => received.filter(({ message }) => message === ATTLOG).map(({ body }) => body)

test('it only introduces itself while it is refused', async (t) => {
  const server = await serverThatAnswers(t, () => [403, 'ERROR'])
  const terminal = new SimulatedTerminal({ address: server.address, serial: 'SIM0001' })
  terminal.punch('17\t2026-12-28 08:33:10\t0\t1')
  assert.equal(await terminal.contact(), 'refused')
  assert.equal(await terminal.contact(), 'refused')
  assert.equal(terminal.isApproved, false)
  const introduction = 'GET /iclock/cdata?SN=SIM0001&options=all'
  assert.deepEqual(server.received.map(({ message }) => message), [introduction, introduction])
})

test('it sends its punches once it is approved, and then only asks for commands', async (t) => {
  const server = await serverThatAnswers(t, accepts)
  const terminal = new SimulatedTerminal({ address: server.address, serial: 'SIM0001' })
  terminal.punch('17\t2026-12-28 08:33:10\t0\t1')
  terminal.punch('8\t2026-12-28 08:34:00\t0\t15')
  assert.equal(await terminal.contact(), 'approved')
  assert.equal(await terminal.contact(), 'sent')
  assert.equal(await terminal.contact(), 'idle')
  assert.deepEqual(uploads(server), ['17\t2026-12-28 08:33:10\t0\t1\n8\t2026-12-28 08:34:00\t0\t15\n'])
  assert.equal(server.received.at(-1).message, 'GET /iclock/getrequest?SN=SIM0001')
})

test('it keeps what was not answered with OK, and sends it again', async (t) => {
  const server = await serverThatAnswers(t, accepts)
  const terminal = new SimulatedTerminal({ address: server.address, serial: 'SIM0001' })
  await terminal.contact()
  terminal.punch('17\t2026-12-28 08:33:10\t0\t1')
  for (const failure of [[503, 'ERROR'], [200, 'ERROR: try later']]) {
    server.answer = () => failure
    assert.equal(await terminal.contact(), 'failed')
  }
  terminal.punch('8\t2026-12-28 08:34:00\t0\t15')
  server.answer = accepts
  assert.equal(await terminal.contact(), 'sent')
  assert.equal(uploads(server).at(-1), '17\t2026-12-28 08:33:10\t0\t1\n8\t2026-12-28 08:34:00\t0\t15\n')
  assert.equal(await terminal.contact(), 'idle')
})

test('it keeps its punches while the server is stopped', async () => {
  const terminal = new SimulatedTerminal({ address: 'http://127.0.0.1:1', serial: 'SIM0001' })
  terminal.punch('17\t2026-12-28 08:33:10\t0\t1')
  assert.equal(await terminal.contact(), 'unreachable')
  assert.equal(terminal.waiting, 1)
})

test('it introduces itself again after being blocked', async (t) => {
  const server = await serverThatAnswers(t, accepts)
  const terminal = new SimulatedTerminal({ address: server.address, serial: 'SIM0001' })
  await terminal.contact()
  server.answer = () => [403, 'ERROR']
  assert.equal(await terminal.contact(), 'refused')
  assert.equal(terminal.isApproved, false)
})

test('it can send every upload twice', async (t) => {
  const server = await serverThatAnswers(t, accepts)
  const terminal = new SimulatedTerminal({ address: server.address, serial: 'SIM0001', repeat: true })
  await terminal.contact()
  terminal.punch('17\t2026-12-28 08:33:10\t0\t1')
  assert.equal(await terminal.contact(), 'sent')
  const upload = '17\t2026-12-28 08:33:10\t0\t1\n'
  assert.deepEqual(uploads(server), [upload, upload])
})
