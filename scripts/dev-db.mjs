import { createInterface } from 'node:readline/promises'
import { DEV_SETTINGS_FILE, devDatabase } from './dev-db/location.mjs'
import { writeDevSettings } from './dev-db/devSettings.mjs'

const COMMANDS = { start, stop, delete: deleteAfterAsking }

function start() {
  const database = devDatabase()
  const wasStopped = database.start()
  writeDevSettings(DEV_SETTINGS_FILE, database.url)
  const result = wasStopped ? 'Development database started' : 'The development database was already running'
  console.log(`${result} (PostgreSQL ${database.version}).`)
}

function stop() {
  const wasRunning = devDatabase().stop()
  console.log(wasRunning ? 'Development database stopped.' : 'The development database was not running.')
}

async function deleteAfterAsking() {
  const database = devDatabase()
  const confirmed = process.argv.includes('--yes') || (await confirm(database.folder))
  if (confirmed) database.delete()
  console.log(confirmed ? 'Development database deleted.' : 'Nothing was deleted.')
}

async function confirm(folder) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await terminal.question(`Delete the development database and all its data in ${folder}? (yes/no) `)
  terminal.close()
  return answer.trim().toLowerCase() === 'yes'
}

const command = COMMANDS[process.argv[2]]
try {
  if (!command) throw new Error(`Usage: node scripts/dev-db.mjs ${Object.keys(COMMANDS).join(' | ')}`)
  await command()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
