// What the community likes best:  npm run vote:report
// Reads the live site by default; pass another address to read a local server.
import { recommendations } from './generation.js'

const site = process.argv[2] ?? 'https://studio.asuma.site'
const response = await fetch(`${site}/api/vote/results`)
if (!response.ok) throw new Error(`${site} answered ${response.status}`)
const results = await response.json()

console.log(`${results.votes} votes from ${results.voters} people\n`)
for (const [group, found] of Object.entries(results.groups)) {
  console.log(`${group.toUpperCase()} (${found.votes} votes)`)
  for (const [name, values] of Object.entries(found.parameters)) {
    const ranking = values.map((v) => `${v.value} (${v.strength.toFixed(2)})`).join('  ')
    console.log(`  ${name.padEnd(24)} ${ranking}`)
  }
  for (const { name, from, to } of recommendations(found)) {
    console.log(`  -> change ${name} from ${from} to ${to}`)
  }
  console.log()
}
