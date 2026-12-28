import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { DevDatabase, NotOurFolder } from './DevDatabase.mjs'
import { findPostgresPrograms } from './postgresPrograms.mjs'

function freePort() {
  return new Promise((resolve) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address()
      probe.close(() => resolve(port))
    })
  })
}

async function temporaryDatabase(t) {
  const parent = mkdtempSync(path.join(os.tmpdir(), 'attendance José '))
  const folder = path.join(parent, 'dev')
  const database = new DevDatabase({ folder, port: await freePort(), programs: findPostgresPrograms() })
  t.after(() => {
    if (database.isCreated) database.stop()
    rmSync(parent, { recursive: true })
  })
  return database
}

test('starts, keeps its data and password, stops and is deleted', async (t) => {
  const database = await temporaryDatabase(t)

  assert.equal(database.start(), true)
  const { url } = database
  const createdAt = statSync(path.join(database.data, 'PG_VERSION')).mtimeMs
  assert.equal(database.isRunning, true)
  assert.match(database.version, /^\d+/)

  assert.equal(database.start(), false, 'a second start changes nothing')
  assert.equal(database.stop(), true)
  assert.equal(database.stop(), false, 'a second stop does nothing')
  assert.equal(database.start(), true)
  assert.equal(database.url, url)
  assert.equal(statSync(path.join(database.data, 'PG_VERSION')).mtimeMs, createdAt)

  database.delete()
  assert.equal(existsSync(database.folder), false)
})

test('only this PC can reach it, and always with a password', async (t) => {
  const database = await temporaryDatabase(t)
  database.start()

  const configuration = readFileSync(path.join(database.data, 'postgresql.conf'), 'utf8')
  const access = readFileSync(path.join(database.data, 'pg_hba.conf'), 'utf8')
  assert.match(configuration, /^listen_addresses = '127\.0\.0\.1'$/m)
  assert.doesNotMatch(access, /^[^#\n]*\btrust\b/m)
})

test('a folder that it did not create is never touched', async (t) => {
  const database = await temporaryDatabase(t)
  const document = path.join(database.folder, 'document.txt')
  mkdirSync(database.folder)
  writeFileSync(document, 'mine')

  assert.throws(() => database.delete(), NotOurFolder)
  assert.throws(() => database.start(), NotOurFolder)
  assert.equal(readFileSync(document, 'utf8'), 'mine')
})

test('a port in use is explained', async (t) => {
  const database = await temporaryDatabase(t)
  const other = createServer().listen(database.port, '127.0.0.1')
  t.after(() => other.close())
  await once(other, 'listening')

  assert.throws(() => database.start(), /did not start:[\s\S]*127\.0\.0\.1/)
})
