import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const DATABASE_URL_LINE = /^url = .*$/m

const newSettings = (url) => `# Written by "npm run db:start". Git ignores this file.

[database]
url = "${url}"

[api]
listen = "127.0.0.1:8080"

[logs]
folder = "logs"
`

/** Points the settings at the database, keeping everything else in them. */
export function writeDevSettings(file, url) {
  mkdirSync(path.dirname(file), { recursive: true })
  const current = existsSync(file) ? readFileSync(file, 'utf8') : newSettings(url)
  const updated = current.replace(DATABASE_URL_LINE, `url = "${url}"`)
  if (!existsSync(file) || updated !== current) writeFileSync(file, updated, { mode: 0o600 })
}
