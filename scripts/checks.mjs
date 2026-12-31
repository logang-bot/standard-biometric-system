import { spawn } from 'node:child_process'

const node = process.execPath

/** Everything `npm test` runs. The checks don't depend on each other. */
export const CHECKS = [
  { name: 'Rust tests', command: 'cargo', args: ['test', '--workspace', '--quiet'] },
  { name: 'Type check', command: node, args: ['node_modules/typescript/bin/tsc', '-b'] },
  { name: 'Linter', command: node, args: ['node_modules/eslint/bin/eslint.js', '.'] },
  { name: 'UI tests', command: node, args: ['node_modules/vitest/vitest.mjs', 'run'] },
  { name: 'Script tests', command: node, args: ['--test', 'scripts/**/*.test.mjs', 'simulator/**/*.test.mjs'] },
]

/** Runs one check to its end, keeping its output together. */
export function runCheck({ name, command, args }, env = process.env) {
  return new Promise((resolve) => {
    const chunks = []
    const child = spawn(command, args, { env, stdio: ['ignore', 'pipe', 'pipe'] })
    child.stdout.on('data', (chunk) => chunks.push(chunk))
    child.stderr.on('data', (chunk) => chunks.push(chunk))
    child.on('error', (error) => resolve({ name, passed: false, output: error.message }))
    child.on('close', (code) => resolve({ name, passed: code === 0, output: Buffer.concat(chunks).toString() }))
  })
}
