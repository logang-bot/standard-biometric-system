import { parseArgs } from 'node:util'

const OPTIONS = {
  serial: { type: 'string', default: 'SIM0001' },
  every: { type: 'string', default: '20' },
  days: { type: 'string', default: '0' },
  repeat: { type: 'boolean', default: false },
}

/** What to simulate, from the arguments of the command. */
export function readOptions(args) {
  const { serial, every, days, repeat } = parseArgs({ args, options: OPTIONS }).values
  const options = { serial, every: Number(every), days: Number(days), repeat }
  require(/^[\w-]{1,32}$/.test(serial), '--serial needs 1 to 32 letters, digits, hyphens or underscores')
  require(options.every > 0, '--every needs a number of seconds over 0')
  require(Number.isInteger(options.days) && options.days >= 0, '--days needs a whole number of days')
  return options
}

function require(isRight, help) {
  if (!isRight) throw new Error(help)
}
