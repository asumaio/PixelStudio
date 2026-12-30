// The weekly step:  node vote/evolve.js [site]
//
// 1. Groups with enough new votes get a new generation of variants (vote/pool.json).
// 2. Settings people clearly prefer are written to src/settings/tuned.json, with a description in
//    vote-proposal.md. The workflow turns that into a pull request; nothing changes without it.
import fs from 'node:fs'
import {
  nextGeneration,
  recommendations,
  unique,
  VOTES_PER_GENERATION,
  variantId,
} from './generation.js'
import IMAGES from './images.json' with { type: 'json' }
import { CHOICES, GROUPS } from './space.js'

const site = process.argv[2] ?? 'https://studio.asuma.site'
const path = (name) => new URL(name, import.meta.url)
const readJson = (name) => JSON.parse(fs.readFileSync(path(name), 'utf8'))
const writeJson = (name, value) =>
  fs.writeFileSync(path(name), `${JSON.stringify(value, null, 2)}\n`)

const response = await fetch(`${site}/api/vote/results`)
if (!response.ok) throw new Error(`${site} answered ${response.status}`)
const results = await response.json()

const pool = readJson('pool.json')
const tuned = readJson('../src/settings/tuned.json')
const proposal = []

// where the pictures of the main branch can be linked from
const PICTURES = `https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY ?? 'asumaio/PixelStudio'}/main/public/vote`

// a table of today's conversion next to the proposed one, for a few pictures of the group
function comparison(group, before, after) {
  const cell = (image, values) => `![](${PICTURES}/${image.id}/${variantId(values)}.png)`
  const rows = IMAGES.filter((image) => image.group === group)
    .slice(0, 4)
    .map((image) => `| ${cell(image, before)} | ${cell(image, after)} |`)
  return ['| Today | Proposed |', '| --- | --- |', ...rows]
}

for (const [name, group] of Object.entries(GROUPS)) {
  const found = results.groups[name]
  const stored = pool[name]
  if (!found || !stored) continue

  if (found.votes - stored.votes >= VOTES_PER_GENERATION) {
    stored.variants = nextGeneration(group.parameters, found, stored.variants)
    stored.generation += 1
    stored.votes = found.votes
    console.log(`${name}: generation ${stored.generation}`)
  }

  // some groups share their preset with another one, and may not change it
  const changes = group.promotes === false ? [] : recommendations(found)
  if (!changes.length) continue
  // the proposed settings have to be rendered, so that the pull request can show them
  const after = { ...found.current }
  for (const change of changes) after[change.name] = change.to
  stored.variants = unique([...stored.variants, after])
  proposal.push(`### ${name} preset (\`${group.preset}\`), ${found.votes} votes`, '')
  for (const { name: parameter, from, to } of changes) {
    proposal.push(`- \`${parameter}\`: ${from} → ${to}`)
    if (parameter.includes('.')) {
      tuned.tuning[parameter] = to
    } else {
      tuned.presets[group.preset] ??= {}
      Object.assign(tuned.presets[group.preset], CHOICES[parameter]?.[to] ?? { [parameter]: to })
    }
  }
  proposal.push('', ...comparison(name, found.current, after), '')
}

writeJson('pool.json', pool)
if (proposal.length) {
  writeJson('../src/settings/tuned.json', tuned)
  const intro =
    'People clearly prefer these settings. Compare them on the vote page before merging.'
  fs.writeFileSync(path('../vote-proposal.md'), `${intro}\n\n${proposal.join('\n')}`)
}
