import { CHECKS, runCheck } from './checks.mjs'
import { devDatabase } from './dev-db/location.mjs'

async function runEveryCheck(env) {
  const results = await Promise.all(CHECKS.map((check) => runCheck(check, env).then(report)))
  return results.filter(({ passed }) => !passed).map(({ name }) => name)
}

function report(result) {
  const { name, passed, output } = result
  console.log(`\n=== ${name}: ${passed ? 'passed' : 'FAILED'}\n${output.trimEnd()}`)
  return result
}

const database = devDatabase()
const startedHere = database.start()
const failed = await runEveryCheck({ ...process.env, DATABASE_URL: database.url })
if (startedHere) database.stop()

console.log(failed.length > 0 ? `\nFailed: ${failed.join(', ')}` : '\nAll checks passed.')
process.exitCode = failed.length > 0 ? 1 : 0
