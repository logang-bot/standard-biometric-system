import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'

const REQUIRED_PROGRAMS = ['initdb', 'pg_ctl', 'psql']

const VERSIONED_ROOTS = {
  linux: ['/usr/lib/postgresql'],
  win32: ['C:\\Program Files\\PostgreSQL'],
}

const INSTALL_HELP = {
  linux: 'Install it with "sudo pacman -S postgresql" (Arch) or "sudo apt install postgresql" (Debian, Ubuntu).',
  win32: 'Download it from https://www.postgresql.org/download/windows/ and run the installer.',
}

const THIS_SYSTEM = {
  platform: process.platform,
  env: process.env,
  exists: existsSync,
  list: (folder) => (existsSync(folder) ? readdirSync(folder) : []),
}

export class PostgresNotInstalled extends Error {
  constructor(platform) {
    const help = INSTALL_HELP[platform] ?? 'See https://www.postgresql.org/download/.'
    super(`PostgreSQL was not found. ${help}\nIf it is installed, set PG_BIN to the folder that has initdb.`)
    this.name = 'PostgresNotInstalled'
  }
}

/** The folder with PostgreSQL's programs. */
export function findPostgresPrograms(system = THIS_SYSTEM) {
  const folder = candidateFolders(system).find((candidate) => hasEveryProgram(candidate, system))
  if (!folder) throw new PostgresNotInstalled(system.platform)
  return folder
}

function candidateFolders(system) {
  const { delimiter } = pathsOf(system)
  const onPath = (system.env.PATH ?? system.env.Path ?? '').split(delimiter)
  return [system.env.PG_BIN, ...onPath, ...versionedFolders(system)].filter(Boolean)
}

function versionedFolders(system) {
  const newestFirst = (a, b) => Number.parseInt(b, 10) - Number.parseInt(a, 10)
  return (VERSIONED_ROOTS[system.platform] ?? []).flatMap((root) =>
    system
      .list(root)
      .sort(newestFirst)
      .map((version) => pathsOf(system).join(root, version, 'bin')),
  )
}

function hasEveryProgram(folder, system) {
  const extension = system.platform === 'win32' ? '.exe' : ''
  return REQUIRED_PROGRAMS.every((name) => system.exists(pathsOf(system).join(folder, name + extension)))
}

function pathsOf({ platform }) {
  return platform === 'win32' ? path.win32 : path.posix
}
