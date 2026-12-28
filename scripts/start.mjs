import { spawn, spawnSync } from 'node:child_process'
import path from 'node:path'
import { writeDevSettings } from './dev-db/devSettings.mjs'
import { DEV_SETTINGS_FILE, devDatabase, PROJECT_FOLDER } from './dev-db/location.mjs'

const IN_PROJECT = { cwd: PROJECT_FOLDER, stdio: 'inherit' }
const SERVER = 'attendance-server'

function buildServer() {
  const { status } = spawnSync('cargo', ['build', '--bin', SERVER], IN_PROJECT)
  if (status !== 0) throw new Error('The server could not be built.')
}

function startServer() {
  const target = process.env.CARGO_TARGET_DIR ?? path.join(PROJECT_FOLDER, 'target')
  return spawn(path.join(target, 'debug', SERVER), ['--config', DEV_SETTINGS_FILE], IN_PROJECT)
}

function startApplication() {
  const tauri = path.join(PROJECT_FOLDER, 'node_modules', '@tauri-apps', 'cli', 'tauri.js')
  return spawn(process.execPath, [tauri, 'dev', ...process.argv.slice(2)], IN_PROJECT)
}

const ended = (child) => new Promise((resolve) => child.once('exit', resolve))

async function runUntilTheWindowCloses() {
  const server = startServer()
  const serverEnded = ended(server)
  const application = startApplication()
  process.on('SIGINT', () => {})
  process.on('SIGTERM', () => application.kill())
  await ended(application)
  server.kill()
  await serverEnded
}

buildServer()
const database = devDatabase()
const startedHere = database.start()
writeDevSettings(DEV_SETTINGS_FILE, database.url)
await runUntilTheWindowCloses()
if (startedHere) database.stop()
console.log('Everything that was started has stopped.')
