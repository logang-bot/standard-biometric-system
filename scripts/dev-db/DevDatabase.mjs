import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const NAME = 'attendance'
const MARK = 'attendance-dev-database'
const ONLY_OWNER = { mode: 0o600 }

export class NotOurFolder extends Error {
  constructor(folder) {
    super(`${folder} was not created by this script, so it is left as it is.`)
    this.name = 'NotOurFolder'
  }
}

/** A private PostgreSQL server for development, in its own folder and port. */
export class DevDatabase {
  constructor({ folder, port, programs }) {
    this.folder = folder
    this.port = port
    this.programs = programs
    this.data = path.join(folder, 'data')
    this.log = path.join(folder, 'postgres.log')
    this.mark = path.join(folder, MARK)
    this.passwordFile = path.join(folder, 'password')
  }

  get url() {
    return `postgres://${NAME}:${this.#password()}@127.0.0.1:${this.port}/${NAME}`
  }

  get isCreated() {
    return existsSync(path.join(this.data, 'PG_VERSION'))
  }

  get isRunning() {
    return this.isCreated && this.#attempt('pg_ctl', ['-D', this.data, 'status']).status === 0
  }

  /** For example, `18.7`. */
  get version() {
    return this.#run('pg_ctl', ['--version']).match(/\d+(\.\d+)*/)[0]
  }

  /** Creates it if needed. Returns whether it was stopped before. */
  start() {
    if (!this.isCreated) this.#create()
    const wasStopped = !this.isRunning
    if (wasStopped) this.#launch()
    if (!this.#hasDatabase()) this.#query('postgres', `CREATE DATABASE ${NAME}`)
    return wasStopped
  }

  /** Returns whether it was running before. */
  stop() {
    const wasRunning = this.isRunning
    if (wasRunning) this.#run('pg_ctl', ['-D', this.data, '-m', 'fast', '-w', 'stop'])
    return wasRunning
  }

  delete() {
    if (!existsSync(this.folder)) return
    this.#requireOurs()
    this.stop()
    rmSync(this.folder, { recursive: true })
  }

  #create() {
    if (existsSync(this.folder)) this.#requireOurs()
    mkdirSync(this.folder, { recursive: true })
    writeFileSync(this.mark, 'Development database of the attendance system.\n')
    writeFileSync(this.passwordFile, randomBytes(24).toString('hex'), ONLY_OWNER)
    this.#run('initdb', this.#creationOptions())
    appendFileSync(path.join(this.data, 'postgresql.conf'), this.#configuration())
  }

  #requireOurs() {
    if (!existsSync(this.mark)) throw new NotOurFolder(this.folder)
  }

  #creationOptions() {
    const access = ['--auth=scram-sha-256', `--pwfile=${this.passwordFile}`]
    return ['-D', this.data, '-U', NAME, '--encoding=UTF8', '--locale=C', ...access]
  }

  #configuration() {
    const onlyThisPc = "listen_addresses = '127.0.0.1'\nunix_socket_directories = ''"
    return `\n${onlyThisPc}\nport = ${this.port}\nsynchronous_commit = off\n`
  }

  #launch() {
    const args = ['-D', this.data, '-l', this.log, '-w', 'start']
    const { status } = spawnSync(this.#program('pg_ctl'), args, { stdio: 'ignore' })
    if (status !== 0) throw new Error(`PostgreSQL did not start:\n${this.#lastLogLines()}`)
  }

  #lastLogLines() {
    return existsSync(this.log) ? readFileSync(this.log, 'utf8').trimEnd().split('\n').slice(-8).join('\n') : ''
  }

  #hasDatabase() {
    return this.#query('postgres', `SELECT 1 FROM pg_database WHERE datname = '${NAME}'`).trim() === '1'
  }

  #query(database, sql) {
    const target = ['-h', '127.0.0.1', '-p', String(this.port), '-U', NAME, '-d', database]
    return this.#run('psql', [...target, '--no-psqlrc', '-tAc', sql])
  }

  #run(program, args) {
    const { status, stdout, stderr, error } = this.#attempt(program, args)
    if (status !== 0) throw new Error(`${program} failed: ${error?.message ?? stderr}`)
    return stdout
  }

  #attempt(program, args) {
    const env = { ...process.env, PGPASSWORD: this.#password() }
    return spawnSync(this.#program(program), args, { env, encoding: 'utf8' })
  }

  #program(name) {
    return path.join(this.programs, name)
  }

  #password() {
    return readFileSync(this.passwordFile, 'utf8')
  }
}
