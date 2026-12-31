import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const DATABASE_URL_LINE = /^url = .*$/m
const TERMINALS_SECTION = /^\[terminals\]/m

const TERMINALS = `[terminals]
listen = "127.0.0.1:8081"
`

const newSettings = (url) => `# Written by "npm run db:start". Git ignores this file.

[database]
url = "${url}"

[api]
listen = "127.0.0.1:8080"

${TERMINALS}
[logs]
folder = "logs"
`

/** Points the settings at the database, keeping everything else in them. */
export function writeDevSettings(file, url) {
  mkdirSync(path.dirname(file), { recursive: true })
  const current = existsSync(file) ? readFileSync(file, 'utf8') : newSettings(url)
  const updated = withTerminals(current.replace(DATABASE_URL_LINE, `url = "${url}"`))
  if (!existsSync(file) || updated !== current) writeFileSync(file, updated, { mode: 0o600 })
}

/** Settings from before the terminals don't have their address. */
function withTerminals(settings) {
  return TERMINALS_SECTION.test(settings) ? settings : `${settings.trimEnd()}\n\n${TERMINALS}`
}
