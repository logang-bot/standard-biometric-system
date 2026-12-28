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
