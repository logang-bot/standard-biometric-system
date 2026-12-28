import assert from 'node:assert/strict'
import test from 'node:test'
import { findPostgresPrograms, PostgresNotInstalled } from './postgresPrograms.mjs'

function fakeSystem({ platform, env = {}, folders }) {
  const isInstalled = (file) => folders.some((folder) => file.startsWith(folder))
  const versions = (root) => folders.filter((folder) => folder.startsWith(root)).map((folder) => versionIn(folder, root))
  return { platform, env, exists: isInstalled, list: versions }
}

const versionIn = (folder, root) => folder.slice(root.length + 1).split(/[\\/]/)[0]

test('PG_BIN wins over the PATH', () => {
  const system = fakeSystem({
    platform: 'linux',
    env: { PG_BIN: '/opt/pg/bin', PATH: '/usr/bin' },
    folders: ['/opt/pg/bin', '/usr/bin'],
  })
  assert.equal(findPostgresPrograms(system), '/opt/pg/bin')
})

test('the PATH is searched in order', () => {
  const system = fakeSystem({ platform: 'linux', env: { PATH: '/bin:/usr/bin' }, folders: ['/usr/bin'] })
  assert.equal(findPostgresPrograms(system), '/usr/bin')
})

test('the newest version is used when it is not in the PATH', () => {
  const folders = ['/usr/lib/postgresql/9/bin', '/usr/lib/postgresql/18/bin', '/usr/lib/postgresql/16/bin']
  const system = fakeSystem({ platform: 'linux', env: { PATH: '/usr/bin' }, folders })
  assert.equal(findPostgresPrograms(system), '/usr/lib/postgresql/18/bin')
})

test('the usual Windows folder is found', () => {
  const folder = 'C:\\Program Files\\PostgreSQL\\18\\bin'
  const system = fakeSystem({ platform: 'win32', env: { Path: 'C:\\Windows' }, folders: [folder] })
  assert.equal(findPostgresPrograms(system), folder)
})

test('when it is not installed, the error says how to install it', () => {
  const linux = fakeSystem({ platform: 'linux', env: { PATH: '/usr/bin' }, folders: [] })
  const windows = fakeSystem({ platform: 'win32', folders: [] })
  assert.throws(() => findPostgresPrograms(linux), PostgresNotInstalled)
  assert.throws(() => findPostgresPrograms(linux), /pacman -S postgresql/)
  assert.throws(() => findPostgresPrograms(windows), /postgresql\.org\/download\/windows/)
})
