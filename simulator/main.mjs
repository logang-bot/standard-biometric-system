import { setTimeout as sleep } from 'node:timers/promises'
import { punchAt, punchesOfDaysBefore } from './inventedPunches.mjs'
import { readOptions } from './options.mjs'
import { SimulatedTerminal } from './SimulatedTerminal.mjs'

const ADDRESS = 'http://127.0.0.1:8081'
const LONGEST_SILENCE_MS = 10_000
const WAIT_WHILE_REFUSED_MS = 5_000

const RESULTS = {
  refused: 'Refused. Approve it in Terminales, in the application.',
  unreachable: 'The server does not answer.',
  failed: 'The server could not save the punches.',
  approved: 'Approved.',
}

/** Behaves like a terminal until someone stops it. */
async function run({ serial, every, days, repeat }) {
  const terminal = new SimulatedTerminal({ address: ADDRESS, serial, repeat })
  punchesOfDaysBefore(days, new Date()).forEach((line) => terminal.punch(line))
  let nextPunch = Date.now()
  for (let last; ; ) {
    last = await contact(terminal, { serial, last })
    await sleep(waitAfter(last, terminal, nextPunch))
    if (terminal.isApproved && Date.now() >= nextPunch) {
      terminal.punch(punchAt(new Date()))
      nextPunch = Date.now() + every * 1000
    }
  }
}

async function contact(terminal, { serial, last }) {
  const { waiting } = terminal
  const result = await terminal.contact()
  if (result === 'sent') console.log(`${serial}: punches sent: ${waiting}.`)
  if (result !== last && RESULTS[result]) console.log(`${serial}: ${RESULTS[result]} Punches waiting: ${waiting}.`)
  return result
}

function waitAfter(result, { isApproved }, nextPunch) {
  if (result === 'approved') return 0
  return isApproved ? Math.min(LONGEST_SILENCE_MS, Math.max(0, nextPunch - Date.now())) : WAIT_WHILE_REFUSED_MS
}

try {
  await run(readOptions(process.argv.slice(2)))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
