import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { writeDevSettings } from './devSettings.mjs'

function temporaryFile(t) {
  const folder = mkdtempSync(path.join(os.tmpdir(), 'attendance-settings-'))
  t.after(() => rmSync(folder, { recursive: true }))
  return path.join(folder, '.dev-data', 'server.toml')
}

test('creates the settings, and leaves them alone when they are right', (t) => {
  const file = temporaryFile(t)
  writeDevSettings(file, 'postgres://a')
  const { mtimeMs } = statSync(file)
  writeDevSettings(file, 'postgres://a')

  assert.match(readFileSync(file, 'utf8'), /^url = "postgres:\/\/a"$/m)
  assert.equal(statSync(file).mtimeMs, mtimeMs)
})

test('a new database keeps the settings changed by hand', (t) => {
  const file = temporaryFile(t)
  writeDevSettings(file, 'postgres://a')
  writeFileSync(file, readFileSync(file, 'utf8').replace(':8080', ':9000'))
  writeDevSettings(file, 'postgres://b')

  const settings = readFileSync(file, 'utf8')
  assert.match(settings, /^url = "postgres:\/\/b"$/m)
  assert.match(settings, /127\.0\.0\.1:9000/)
})

test('settings from before the terminals get their address, and the rest stays the same', (t) => {
  const file = temporaryFile(t)
  writeDevSettings(file, 'postgres://a')
  const complete = readFileSync(file, 'utf8')
  assert.match(complete, /^\[terminals\]\nlisten = "127\.0\.0\.1:8081"$/m)

  const api = '[api]\nlisten = "127.0.0.1:9000"'
  const fromBefore = `# Mine\n[database]\nurl = "postgres://a"\n\n${api}\n\n[logs]\nfolder = "other"`
  writeFileSync(file, fromBefore)
  writeDevSettings(file, 'postgres://a')
  const completed = readFileSync(file, 'utf8')
  assert.equal(completed, `${fromBefore}\n\n[terminals]\nlisten = "127.0.0.1:8081"\n`)

  writeDevSettings(file, 'postgres://a')
  assert.equal(readFileSync(file, 'utf8'), completed)
})
