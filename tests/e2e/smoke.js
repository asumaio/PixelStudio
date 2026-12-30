// Walks through the built studio end to end:  npm run test:e2e
import assert from 'node:assert'
import os from 'node:os'
import path from 'node:path'
import { done, launch, open, ROOT, serve } from './helpers.js'

const example = (f) => path.join(ROOT, 'tests', 'fixtures', f)
const temporary = (f) => path.join(os.tmpdir(), `ps-test-${f}`)

;(async () => {
  const browser = await launch(),
    server = await serve(),
    errors = []
  const page = await open(browser, `${server.url}/?test`, errors),
    inPage = (f) => page.evaluate(f),
    ok = (text) => console.log('ok -', text)
  await page.setInputFiles('#file', example('mascot.svg'))
  await done(page)
  await page.fill('#w', '128')
  await page.press('#w', 'Tab')
  await done(page)
  assert.deepStrictEqual(
    await inPage(() => [pixelStudio.state.artWidth, pixelStudio.state.artHeight]),
    [128, 128],
  )
  assert(
    await inPage(() =>
      performance.getEntriesByType('resource').some((e) => /worker.*\.js$/.test(e.name)),
    ),
    'the Worker did not start',
  )
  assert(
    (await inPage(async () => (await document.fonts.load('14px PX')).length)) > 0,
    'the font did not load',
  )
  ok('converts in the Worker')

  // the rest uses a PNG: an SVG is redrawn as vector and, reopened from a project, may change a few pixels
  const png = await inPage(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 600
    c.getContext('2d', { willReadFrequently: true }).drawImage(
      pixelStudio.state.sourceImage,
      0,
      0,
      600,
      600,
    )
    return c.toDataURL().split(',')[1]
  })
  await page.setInputFiles('#file', {
    name: 'mascot.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  })
  await done(page)
  await page.fill('#w', '128')
  await page.press('#w', 'Tab')
  await done(page)
  const art = () => inPage(() => pixelStudio.artCanvas(1).toDataURL())
  const before = await art()
  const box = await page.locator('#view').boundingBox(),
    x = box.x + box.width / 2,
    y = box.y + box.height / 2
  const drag = async () => {
    await page.mouse.move(x - 40, y - 40)
    await page.mouse.down()
    await page.mouse.move(x + 40, y + 30, { steps: 4 })
    await page.mouse.up()
  }
  for (const t of ['pen', 'erase', 'line', 'rect', 'oval', 'fill', 'wand']) {
    await page.click(`[data-t=${t}]`)
    await drag()
  }
  await page.click('[data-t=text]')
  await page.click('#tApply')
  assert.notStrictEqual(await art(), before)
  for (let i = 0; i < 20; i++) await page.click('#undo')
  assert.strictEqual(await art(), before)
  ok('tools and undo')

  await page.click('[data-t=crop]')
  await drag()
  await done(page)
  assert.notStrictEqual(await art(), before)
  await page.click('#undo')
  await done(page)
  assert.strictEqual(await art(), before)
  ok('crop and undo')

  await page.click('#export')
  for (const id of ['xPng', 'xGuide', 'xCsv']) {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click(`#${id}`)])
    await dl.saveAs(temporary(id))
  }
  await page.keyboard.press('Escape')
  ok('export PNG, guide and CSV')

  const [projectDownload] = await Promise.all([page.waitForEvent('download'), page.click('#saveP')])
  assert.strictEqual(projectDownload.suggestedFilename(), 'pixelstudio-project.json')
  await projectDownload.saveAs(temporary('project.json'))
  await page.click('#saveStyle')
  assert.deepStrictEqual(await page.locator('#mine em').allTextContents(), ['test'])
  for (const g of ['ppEarth', 'ppMoon', 'pixelcanvas', 'wplace']) {
    await page.selectOption('#game', g)
    await done(page)
  }
  await page.setInputFiles('#pfile', temporary('project.json'))
  await done(page)
  assert.strictEqual(await art(), before)
  ok('project, styles and games')

  await page.waitForTimeout(3500)
  await page.reload()
  await page.click('#resume')
  await done(page)
  assert.strictEqual(await art(), before)
  ok('autosave')

  assert.deepStrictEqual(errors, [])
  await browser.close()
  server.close()
  console.log('all good')
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
