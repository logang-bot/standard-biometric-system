import { CHECKS, runCheck } from './checks.mjs'

function report({ name, passed, output }) {
  console.log(`\n=== ${name}: ${passed ? 'passed' : 'FAILED'}\n${output.trimEnd()}`)
}

const results = await Promise.all(
  CHECKS.map(async (check) => {
    const result = await runCheck(check)
    report(result)
    return result
  }),
)

const failed = results.filter(({ passed }) => !passed).map(({ name }) => name)
console.log(failed.length > 0 ? `\nFailed: ${failed.join(', ')}` : '\nAll checks passed.')
process.exitCode = failed.length > 0 ? 1 : 0
