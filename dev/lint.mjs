// Runs Shopify's own theme check on the theme: node dev/lint.mjs
import { themeCheckRun } from '@shopify/theme-check-node'
const { offenses } = await themeCheckRun(process.cwd(), process.cwd() + '/.theme-check.yml')
for (const o of offenses) console.log(`${o.uri.split('/').slice(-2).join('/')}:${o.start.line + 1} ${['error', 'warning', 'info'][o.severity]} ${o.check}: ${o.message}`)
console.log(offenses.length ? `${offenses.length} to look at` : 'Nothing to fix'); process.exit(offenses.some((o) => o.severity === 0) ? 1 : 0)
