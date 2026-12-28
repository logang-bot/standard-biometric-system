import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DevDatabase } from './DevDatabase.mjs'
import { findPostgresPrograms } from './postgresPrograms.mjs'

export const PROJECT_FOLDER = fileURLToPath(new URL('../..', import.meta.url))
export const DEV_SETTINGS_FILE = path.join(PROJECT_FOLDER, '.dev-data', 'server.toml')

const PORT = 5433

/** The development database of this user, shared by every copy of the project. */
export function devDatabase() {
  return new DevDatabase({ folder: devDatabaseFolder(), port: PORT, programs: findPostgresPrograms() })
}

function devDatabaseFolder() {
  const home = os.homedir()
  const linux = process.env.XDG_DATA_HOME ?? path.join(home, '.local', 'share')
  const windows = process.env.LOCALAPPDATA ?? path.join(home, 'AppData', 'Local')
  return path.join(process.platform === 'win32' ? windows : linux, 'attendance-dev')
}
