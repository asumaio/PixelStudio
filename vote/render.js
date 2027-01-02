// Converts every vote image with every variant into public/vote/:  npm run vote:render
// Only what is missing is converted, unless the engine changed since the last run.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { done, launch, open, ROOT, serve } from '../tests/e2e/helpers.js'
import { firstGeneration, unique, variantId } from './generation.js'
import IMAGES from './images.json' with { type: 'json' }
import { CHOICES, GROUPS } from './space.js'

const OUTPUT = path.join(ROOT, 'public', 'vote')
const POOL = path.join(ROOT, 'vote', 'pool.json')
const WIDTH = 220

// a fingerprint of everything that decides what a conversion looks like
function engineVersion() {
  const hash = createHash('sha1')
  const add = (file) => {
    if (fs.statSync(file).isDirectory()) {
      for (const name of fs.readdirSync(file).sort()) add(path.join(file, name))
    } else {
      hash.update(fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n'))
    }
  }
  for (const part of [
    'engine',
    'app/dither',
    'app/convert',
    'app/settings/presets.ts',
    'tuned.json',
  ]) {
    add(path.join(ROOT, 'src', part))
  }
  return hash.digest('hex').slice(0, 10)
}

// a small seeded generator, so that the first generation is the same on every computer
function seeded(seed) {
  let state = seed
  return () => {
    state = (state * 48271) % 2147483647
    return state / 2147483647
  }
}

// the values the preset has today
function presetValues(group, preset) {
  return Object.fromEntries(
    Object.keys(group.parameters).map((name) => {
      if (!CHOICES[name]) {
        return [name, name.includes('.') ? preset.tuning[name] : preset.settings[name]]
      }
      const fits = (settings) =>
        Object.entries(settings).every(([k, v]) => preset.settings[k] === v)
      return [name, Object.keys(CHOICES[name]).find((v) => fits(CHOICES[name][v])) ?? 'none']
    }),
  )
}

const readJson = (file, otherwise) =>
  fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : otherwise

const browser = await launch()
const server = await serve()
const errors = []
const page = await open(browser, `${server.url}/?test`, errors)
// without workers the engine runs in the page, where its constants can be changed
await page.addInitScript(() => {
  window.Worker = undefined
})

const engine = engineVersion()
const previous = readJson(path.join(OUTPUT, 'variants.json'), {})
const redrawAll = previous.engine !== engine
const pool = readJson(POOL, {})
const data = { engine, groups: {}, images: [] }

for (const image of IMAGES) {
  const group = GROUPS[image.group]
  const folder = path.join(OUTPUT, image.id)
  fs.mkdirSync(folder, { recursive: true })
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.setInputFiles('#file', path.join(ROOT, image.file))
  await done(page)
  await page.fill('#w', String(WIDTH))
  await page.press('#w', 'Tab')
  await done(page)

  const preset = await page.evaluate((id) => {
    const { PRESETS, TUNING } = window.pixelStudio
    const tuning = {}
    for (const [section, values] of Object.entries(TUNING)) {
      for (const [name, value] of Object.entries(values)) tuning[`${section}.${name}`] = value
    }
    return { settings: PRESETS.find((p) => p.id === id).settings, tuning }
  }, group.preset)
  pool[image.group] ??= {
    generation: 1,
    votes: 0,
    variants: firstGeneration(group.parameters, seeded(7)),
  }
  // the preset as it is comes first
  const variants = unique([presetValues(group, preset), ...pool[image.group].variants]).map(
    (values) => ({ id: variantId(values), values }),
  )
  data.groups[image.group] = { parameters: group.parameters, variants }

  const file = (name) => path.join(folder, `${name}.png`)
  const missing = (name) => redrawAll || !fs.existsSync(file(name))
  const hashOf = (name) =>
    createHash('sha1')
      .update(fs.readFileSync(file(name)))
      .digest('hex')
      .slice(0, 10)
  const save = async (name) => {
    const url = await page.evaluate(() => window.pixelStudio.artCanvas(1).toDataURL())
    fs.writeFileSync(file(name), Buffer.from(url.split(',')[1], 'base64'))
  }

  const convert = async (values, extra = {}) => {
    const settings = { ...preset.settings, ...extra }
    const tuning = { ...preset.tuning }
    for (const [name, value] of Object.entries(values)) {
      if (CHOICES[name]) Object.assign(settings, CHOICES[name][value])
      else if (name.includes('.')) tuning[name] = value
      else settings[name] = value
    }
    await page.evaluate(
      ([settings, tuning]) => {
        const { state, TUNING } = window.pixelStudio
        for (const [key, value] of Object.entries(tuning)) {
          const [section, name] = key.split('.')
          TUNING[section][name] = value
        }
        Object.assign(state.settings, settings)
        document.getElementById('w').dispatchEvent(new Event('change', { bubbles: true }))
      },
      [settings, tuning],
    )
    await done(page)
  }

  const hashes = {}
  for (const variant of variants) {
    if (missing(variant.id)) {
      await convert(variant.values)
      await save(variant.id)
    }
    hashes[variant.id] = hashOf(variant.id)
  }
  // for the attention check: a conversion nobody would prefer
  if (missing('check')) {
    await convert(variants[0].values, { blackWhite: true })
    await save('check')
  }
  // variants of earlier generations are no longer shown
  const wanted = new Set([...variants.map((v) => `${v.id}.png`), 'check.png', 'original.webp'])
  for (const name of fs.readdirSync(folder)) {
    if (!wanted.has(name)) fs.rmSync(path.join(folder, name))
  }
  // the original, to compare with. It does not depend on the engine, and every system encodes
  // WebP a little differently, so it is only written once.
  const originalFile = path.join(folder, 'original.webp')
  if (!fs.existsSync(originalFile)) {
    const original = await page.evaluate(() => {
      const { sourceImage } = window.pixelStudio.state
      const scale = Math.min(1, 640 / sourceImage.width)
      const canvas = document.createElement('canvas')
      canvas.width = sourceImage.width * scale
      canvas.height = sourceImage.height * scale
      canvas.getContext('2d').drawImage(sourceImage, 0, 0, canvas.width, canvas.height)
      return canvas.toDataURL('image/webp', 0.9)
    })
    fs.writeFileSync(originalFile, Buffer.from(original.split(',')[1], 'base64'))
  }

  data.images.push({ id: image.id, group: image.group, credit: image.credit, hashes })
  console.log(image.id, new Set(Object.values(hashes)).size, 'different results')
}

// pictures taken out of images.json leave nothing behind
const ids = new Set(IMAGES.map((image) => image.id))
for (const entry of fs.readdirSync(OUTPUT, { withFileTypes: true })) {
  if (entry.isDirectory() && !ids.has(entry.name)) {
    fs.rmSync(path.join(OUTPUT, entry.name), { recursive: true })
  }
}
fs.writeFileSync(POOL, `${JSON.stringify(pool, null, 2)}\n`)
fs.writeFileSync(path.join(OUTPUT, 'variants.json'), `${JSON.stringify(data)}\n`)
console.log('errors', errors)
await browser.close()
server.close()
