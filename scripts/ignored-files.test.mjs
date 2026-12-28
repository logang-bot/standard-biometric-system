import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'

const MUST_BE_IGNORED = [
  'target/debug/attendance-server',
  'node_modules/react/index.js',
  'dist/index.html',
  'src-tauri/gen/schemas/desktop-schema.json',
  '.env',
  '.env.local',
  'server.toml',
  'server/server.toml',
  'certificates/server.key',
  'certificates/server.pem',
  '.dev-data/server.toml',
  '.dev-data/logs/attendance.log',
  '.dev-data/terminal-messages/2026-12-28.txt',
  'attendance.dump',
  'attendance.backup',
  'copies/attendance.sql.gz',
  'Asistencia-setup.exe',
  '.claude/settings.local.json',
]

const MUST_BE_KEPT = [
  '.env.example',
  'server/server.example.toml',
  'Cargo.lock',
  'package-lock.json',
  'server/migrations/0001_baseline.sql',
  'src-tauri/tauri.conf.json',
  'src-tauri/icons/icon.ico',
  'docs/design.md',
  'DESIGN.md',
  'openspec/config.yaml',
  '.agents/skills/openspec/SKILL.md',
  '.claude/skills/openspec',
  '.github/workflows/ci.yml',
]

function ignoredAmong(paths) {
  const args = ['check-ignore', '--no-index', '--stdin']
  const { stdout, status, stderr } = spawnSync('git', args, { input: paths.join('\n'), encoding: 'utf8' })
  assert.ok(status === 0 || status === 1, `git check-ignore failed: ${stderr}`)
  return stdout.split(/\r?\n/).filter(Boolean)
}

test('private and generated files are ignored', () => {
  const ignored = ignoredAmong(MUST_BE_IGNORED)
  const missing = MUST_BE_IGNORED.filter((path) => !ignored.includes(path))
  assert.deepEqual(missing, [], `.gitignore no longer ignores: ${missing.join(', ')}`)
})

test('files that others need are not ignored', () => {
  const ignored = ignoredAmong(MUST_BE_KEPT)
  assert.deepEqual(ignored, [], `.gitignore wrongly ignores: ${ignored.join(', ')}`)
})
