// Builds the single file page:  node artist/build.mjs [output]
import fs from 'node:fs'

const here = (name) => new URL(name, import.meta.url)
const core = fs.readFileSync(here('core.js'), 'utf8').replace(/^export /gm, '')
const html = fs.readFileSync(here('page.html'), 'utf8').replace('/*CORE*/', () => core)
const out = process.argv[2] || here('motor-artista.html')
fs.writeFileSync(out, html)
console.log(`written ${out}`)
