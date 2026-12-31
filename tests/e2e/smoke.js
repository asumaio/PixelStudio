// Walks through the built studio end to end:  npm run test:e2e
import assert from 'node:assert'
import fs from 'node:fs'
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
    (await inPage(async () => (await document.fonts.load('14px Inter')).length)) > 0,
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

  // the dots brush is undone and redone like any other tool
  const dotted = () => inPage(() => pixelStudio.state.ditherMask.filter((v) => v).length)
  await page.click('[data-t=dither]')
  await drag()
  const painted = await dotted()
  const withDots = await art()
  assert(painted > 0, 'the dots brush marked nothing')
  await page.click('#undo')
  assert.strictEqual(await dotted(), 0)
  assert.strictEqual(await art(), before)
  await page.click('#redo')
  assert.strictEqual(await dotted(), painted)
  assert.strictEqual(await art(), withDots)
  await page.click('#undo')
  ok('dots undo and redo')

  // the wand selects and leaves the art alone
  await page.click('[data-t=wand]')
  await page.mouse.click(x, y)
  assert(await inPage(() => pixelStudio.state.selection?.some((v) => v)))
  assert.strictEqual(await art(), before)
  await page.click('#sNone')
  ok('wand selects')

  for (const [openers, dialog] of [
    [['#helpMenu > summary', '#help'], '#keys'],
    [['#export'], '#exports'],
    [['#settings'], '#prefs'],
  ]) {
    for (const opener of openers) await page.click(opener)
    await page.click(`${dialog} form button`)
    assert(!(await page.locator(dialog).isVisible()), `${dialog} did not close`)
  }
  ok('dialogs close')

  await page.click('[data-t=crop]')
  await drag()
  await done(page)
  assert.notStrictEqual(await art(), before)
  await page.click('#undo')
  await done(page)
  assert.strictEqual(await art(), before)
  ok('crop and undo')

  const preset = async (id) => {
    const card = page.locator(`#styles [data-style=${id}]`)
    await card.click()
    await done(page)
  }
  const openDots = () => page.$eval('#dotsSection', (section) => (section.open = true))
  const styleId = () => inPage('window.pixelStudio.state.styleId')

  await preset('mosaic')
  assert(await inPage(() => pixelStudio.state.conversion.shading.level.some((v) => v)))
  assert(await inPage(`document.querySelector('[data-setting=evenAreas]').closest('label').hidden`))
  ok('checkerboard style')

  // controls that would change nothing are hidden
  const shown = (selector) =>
    inPage(`!document.querySelector('${selector}').closest('label').hidden`)
  await preset('flat')
  assert(!(await shown('[data-setting=detail]')))
  assert(await shown('[data-setting=saturation]'))
  const flat = await art()
  await page.$eval('[data-setting=saturation]', (input) => {
    input.value = '0'
    input.dispatchEvent(new Event('input'))
  })
  await done(page)
  assert.notStrictEqual(await art(), flat, 'saturation did nothing in flat colour mode')
  ok('no dead controls in flat colour mode')

  // reducing has no dots to choose; dithering is one click and always has them
  await preset('crisp')
  assert.strictEqual(await inPage('window.pixelStudio.state.settings.dither'), 0)
  assert(await page.locator('#dotsSection').isHidden())
  const reduced = await art()
  await preset('dithered')
  assert(await page.locator('#fArt').isVisible())
  assert(await page.locator('#fSolid').isHidden())
  assert.notStrictEqual(await art(), reduced, 'dithering did nothing')
  ok('reduce and dithered styles')

  await preset('anime')
  await openDots()
  // artist shading also works while painting by zones
  await page.click('#fArt')
  await done(page)
  const shaded = await inPage(
    'window.pixelStudio.state.conversion.shading.level.filter((v) => v).length',
  )
  const size = await inPage('window.pixelStudio.state.rendered.length')
  assert(shaded > size / 100, `only ${shaded} of ${size} pixels are shaded`)
  ok('artist shading with paint by zones')

  // changed values are marked, the style reads "edited" and a reset takes them back
  await preset('draw')
  await preset('anime')
  const clean = await art()
  const chosen = () => inPage(`document.querySelector('#styles .card.on').dataset.style`)
  assert.strictEqual(await chosen(), 'anime')
  await page.click('#fine details summary')
  await page.$eval('[data-setting=brightness]', (input) => {
    input.value = '130'
    input.dispatchEvent(new Event('input'))
  })
  await done(page)
  assert.strictEqual(await page.locator('#styles .card.modified').count(), 1)
  assert.strictEqual(await styleId(), 'anime')
  assert.strictEqual(await page.locator('#fine label.changed').count(), 1)
  await page.click('#resetStyle')
  await done(page)
  assert.strictEqual(await page.locator('#styles .card.modified').count(), 0)
  assert.strictEqual(await art(), clean)
  ok('modified styles can be reset')

  // back to how the image was opened, so that the saved project matches it
  await preset('crisp')

  await page.click('#export')
  for (const id of ['xPng', 'xGuide', 'xCsv']) {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click(`#${id}`)])
    await dl.saveAs(temporary(id))
  }
  await page.fill('#wplacePlace', '1024, 1024, 0, 0')
  const [wplace] = await Promise.all([page.waitForEvent('download'), page.click('#xWplace')])
  await wplace.saveAs(temporary('wplace'))
  // the browser reads the indexed PNG inside the template back with the colours of the art
  const template = JSON.parse(fs.readFileSync(temporary('wplace'), 'utf8'))
  const differences = await page.evaluate(async (dataUrl) => {
    const image = new Image()
    image.src = dataUrl
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    const decoded = context.getImageData(0, 0, image.width, image.height).data
    const { rendered, edits, paletteRgb } = window.pixelStudio.state
    return [...rendered].filter((value, i) => {
      const colour = edits.get(i) ?? value
      if (colour < 0) return decoded[i * 4 + 3] !== 0
      return paletteRgb[colour].some((channel, c) => decoded[i * 4 + c] !== channel)
    }).length
  }, template.image.dataUrl)
  assert.strictEqual(differences, 0)
  await page.keyboard.press('Escape')
  ok('export PNG, guide, CSV and wplace template')

  await page.click('#fileMenu > summary')
  const [projectDownload] = await Promise.all([page.waitForEvent('download'), page.click('#saveP')])
  assert.strictEqual(projectDownload.suggestedFilename(), 'pixelstudio-project.json')
  await projectDownload.saveAs(temporary('project.json'))
  assert.strictEqual(await page.locator('#fileMenu[open]').count(), 0, 'menu stays open')
  await page.click('#presetMenu > summary')
  await page.click('#saveStyle')
  const mine = page.locator('#myStyles .card.on span')
  assert.match(await mine.textContent(), /^test/)
  await page.setInputFiles('#pfile', temporary('project.json'))
  await done(page)
  assert.strictEqual(await art(), before)
  ok('project and styles')

  // only wplace is built in; the person adds, changes and deletes other palettes
  const palettes = () => page.locator('#game option').allTextContents()
  const hexes = () => inPage(() => pixelStudio.state.paletteHex)
  assert.deepStrictEqual(await palettes(), ['wplace'])
  await page.click('#palNew')
  await page.fill('#custom', '#000000')
  assert(await page.locator('#useCustom').isDisabled(), 'a palette of one colour was accepted')
  await page.fill('#palName', '<b>Four</b>')
  await page.fill('#custom', '#0F380F, #306230 8bac0f #9bbc0f #9bbc0f')
  await page.click('#useCustom')
  await done(page)
  assert.deepStrictEqual(await palettes(), ['wplace', '<b>Four</b>'])
  assert.deepStrictEqual(await hexes(), ['0f380f', '306230', '8bac0f', '9bbc0f'])
  await page.click('#fileMenu > summary')
  const [ownDownload] = await Promise.all([page.waitForEvent('download'), page.click('#saveP')])
  await ownDownload.saveAs(temporary('own.json'))
  await page.click('#palEdit')
  await page.click('#palDelete')
  await done(page)
  assert.deepStrictEqual(await palettes(), ['wplace'])
  // a project brings the palette it was made with
  await page.setInputFiles('#pfile', temporary('own.json'))
  await done(page)
  assert.deepStrictEqual(await palettes(), ['wplace', '<b>Four</b>'])
  assert.strictEqual((await hexes()).length, 4)
  // and so does one made with a game that older versions had
  const old = JSON.parse(fs.readFileSync(temporary('own.json'), 'utf8'))
  delete old.palette
  fs.writeFileSync(temporary('old.json'), JSON.stringify({ ...old, game: 'pixelcanvas' }))
  await page.setInputFiles('#pfile', temporary('old.json'))
  await done(page)
  assert.strictEqual((await hexes()).length, 16)
  await page.setInputFiles('#pfile', temporary('project.json'))
  await done(page)
  assert.strictEqual(await art(), before)
  ok('palettes')

  // panels move, resize, collapse and hide, and the layout is remembered
  const dockOf = (id) => inPage(`document.querySelector('[data-panel=${id}]').parentElement.id`)
  const boxOf = (selector) => page.locator(selector).boundingBox()
  const dragTo = async (fromX, fromY, toX, toY) => {
    await page.mouse.move(fromX, fromY)
    await page.mouse.down()
    await page.mouse.move((fromX + toX) / 2, (fromY + toY) / 2, { steps: 3 })
    await page.mouse.move(toX, toY, { steps: 3 })
    await page.mouse.up()
  }
  const grabPanel = async (id) => {
    const header = await boxOf(`[data-panel=${id}] .header`)
    return [header.x + 120, header.y + 16]
  }
  const leftDock = await boxOf('#left')
  await dragTo(...(await grabPanel('adjust')), leftDock.x + 100, leftDock.y + 10)
  assert.strictEqual(await dockOf('adjust'), 'left')
  assert.strictEqual(await inPage(`document.querySelector('#left .panel').dataset.panel`), 'adjust')
  const stageBox = await boxOf('#stage')
  await dragTo(...(await grabPanel('used')), stageBox.x + stageBox.width / 2, stageBox.y + 200)
  assert.strictEqual(await dockOf('used'), 'right', 'a panel dropped nowhere moved')
  await page.click('[data-panel=adjust] .options > summary')
  await page.click('[data-panel=adjust] .options button:has-text("right")')
  assert.strictEqual(await dockOf('adjust'), 'right')
  await dragTo(leftDock.x + leftDock.width, 400, leftDock.x + leftDock.width + 60, 400)
  const wider = (await boxOf('#left')).width
  assert(Math.abs(wider - leftDock.width - 60) < 3, `the dock is ${wider} wide`)
  await page.click('[data-panel=size] .name')
  assert(await page.locator('#w').isHidden(), 'the panel did not collapse')
  await page.waitForTimeout(3500) // the autosave of the project
  await page.reload()
  assert.strictEqual((await boxOf('#left')).width, wider, 'the layout was forgotten')
  assert.strictEqual((await boxOf('[data-panel=size]')).height, 32)
  await dragTo(leftDock.x + wider, 400, leftDock.x + 20, 400)
  assert(await page.locator('#left').isHidden(), 'the dock did not close')
  await page.click('.edge[data-dock=left]')
  assert(await page.locator('#left').isVisible())
  await page.click('#settings')
  await page.click('#resetLayout')
  await page.click('[data-pref=theme] [data-value=dark]')
  await page.click('[data-pref=toolSide] [data-value=right]')
  await page.click('#prefs form button')
  assert.strictEqual((await boxOf('#left')).width, leftDock.width)
  assert((await boxOf('#rail')).x > 700, 'the tools did not change side')
  await page.reload()
  assert.strictEqual(await inPage('document.documentElement.dataset.theme'), 'dark')
  await page.click('#settings')
  await page.click('#resetPrefs')
  await page.click('#prefs form button')
  ok('panels and settings')

  // the page was just reloaded
  await page.click('#resume')
  await done(page)
  assert.strictEqual(await art(), before)
  ok('autosave')

  // the buttons over the canvas never cover a fitted artwork, and maximising hides the rest
  const covered = () =>
    page.evaluate(() => {
      const { panX, panY, zoom, artWidth, artHeight } = pixelStudio.state
      const canvas = document.getElementById('view').getBoundingClientRect()
      const right = canvas.x + panX + artWidth * zoom
      const bottom = canvas.y + panY + artHeight * zoom
      return [...document.querySelectorAll('.bar:not([hidden]), .edge:not([hidden])')]
        .map((bar) => [bar.id || bar.dataset.dock, bar.getBoundingClientRect()])
        .filter(([, b]) => b.width && b.x < right && b.right > canvas.x + panX)
        .filter(([, b]) => b.y < bottom && b.bottom > canvas.y + panY)
        .map(([name]) => name)
    })
  assert.deepStrictEqual(await covered(), [])
  await page.click('[data-t=pen]')
  assert.deepStrictEqual(await covered(), [])
  await page.click('[data-t=pan]')
  await page.click('#maximise')
  assert(await page.locator('#rail').isHidden())
  assert.deepStrictEqual(await covered(), [])
  await page.keyboard.press('Escape')
  assert(await page.locator('#rail').isVisible())
  ok('canvas controls')

  // a phone: nothing scrolls or falls off the screen, two fingers zoom without painting
  const phone = await browser.newContext({
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true,
  })
  const small = await phone.newPage()
  small.on('pageerror', (e) => errors.push(e.message))
  await small.goto(`${server.url}/?test`)
  await small.setInputFiles('#file', example('mascot.svg'))
  await done(small)
  assert.deepStrictEqual(
    await small.evaluate(() => [document.body.scrollWidth, document.body.scrollHeight]),
    [375, 667],
  )
  const cdp = await phone.newCDPSession(small)
  const touch = (type, points) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([px, py], id) => ({ x: px, y: py, id })),
    })
  const area = await small.locator('#view').boundingBox()
  const middle = [area.x + area.width / 2, area.y + area.height / 2]
  const zoom = () => small.evaluate(() => pixelStudio.state.zoom)
  const zoomBefore = await zoom()
  assert(await small.locator('#export svg').isVisible(), 'Export has no icon')
  await small.tap('[data-tab=draw]')
  await small.tap('[data-t=pen]')
  const apart = (d) => [
    [middle[0] - d, middle[1]],
    [middle[0] + d, middle[1]],
  ]
  await touch('touchStart', apart(20).slice(0, 1))
  await touch('touchStart', apart(20))
  await touch('touchMove', apart(60))
  await touch('touchEnd', [])
  assert((await zoom()) > zoomBefore, 'pinching did not zoom')
  assert.strictEqual(await small.evaluate(() => pixelStudio.state.edits.size), 0)
  const stageHeight = () =>
    small.evaluate(() => document.getElementById('stage').getBoundingClientRect().height)
  const openHeight = await stageHeight()
  await small.tap('[data-tab=draw]')
  assert((await stageHeight()) > openHeight, 'the panel did not fold away')
  await phone.close()
  ok('phone layout and gestures')

  // the original is compared on the same pixel grid, without blur
  await page.evaluate(() => {
    const { state } = window.pixelStudio
    state.showGrid = false
    state.zoom = 16
    // the middle of the picture at the top left of the canvas, on whole cells
    state.panX = -Math.floor(state.artWidth / 2 - 10) * 16
    state.panY = -Math.floor(state.artHeight / 2 - 10) * 16
  })
  await page.keyboard.down('o')
  const sharp = await page.evaluate(() => {
    const context = document.getElementById('view').getContext('2d')
    const ratio = devicePixelRatio
    // every screen pixel inside one cell has the colour of that cell
    let mixed = 0
    for (let y = 0; y < 20; y++) {
      for (let x = 0; x < 20; x++) {
        const [left, top] = [(x * 16 + 2) * ratio, (y * 16 + 2) * ratio]
        const { data } = context.getImageData(left, top, 12 * ratio, 12 * ratio)
        for (let p = 4; p < data.length; p += 4) if (data[p] !== data[0]) mixed++
      }
    }
    return mixed
  })
  await page.keyboard.up('o')
  assert.strictEqual(sharp, 0, 'the original is blurred')
  ok('sharp comparison')

  // every kind of style takes dots over the whole image, and unused controls stay hidden
  for (const id of ['draw', 'photo', 'mosaic']) {
    await preset(id)
    await openDots()
    await page.click('#fSolid')
    await done(page)
    const solid = await art()
    await page.click('#fDots')
    await done(page)
    assert.notStrictEqual(await art(), solid, `no dots in ${id}`)
  }
  await page.click('#fArt')
  await done(page)
  assert(await page.locator('#dcolor').isHidden(), 'dot colour shown with nothing to colour')
  ok('shading works in every kind of style')

  // with an area selected, the panel changes only that area and then gives the image back
  const pixels = () =>
    page.evaluate(() => {
      const { state } = pixelStudio
      return state.rendered.reduce((all, color, i) => all.concat(state.edits.get(i) ?? color), [])
    })
  const whole = await page.evaluate(() => JSON.stringify(pixelStudio.state.settings))
  const untouched = await pixels()
  await page.keyboard.press('Control+a')
  await page.click('#fDots')
  await page.waitForTimeout(400)
  await done(page)
  assert(await page.locator('#w').isHidden(), 'size is shown for an area')
  await page.keyboard.press('Control+d')
  assert.strictEqual(await page.evaluate(() => JSON.stringify(pixelStudio.state.settings)), whole)
  assert.notDeepStrictEqual(await pixels(), untouched, 'the area was not converted')
  ok('the panel edits the selected area')

  // shift adds to a selection and ctrl takes away from it
  const selected = () =>
    page.evaluate(() => pixelStudio.state.selection?.reduce((sum, v) => sum + v, 0) ?? 0)
  await page.click('[data-t=select]')
  const view = await page.locator('#view').boundingBox()
  const dragSelect = async (from, to, key) => {
    if (key) await page.keyboard.down(key)
    await page.mouse.move(view.x + view.width * from, view.y + view.height / 2 - 40)
    await page.mouse.down()
    await page.mouse.move(view.x + view.width * to, view.y + view.height / 2 + 40)
    await page.mouse.up()
    if (key) await page.keyboard.up(key)
  }
  await dragSelect(0.4, 0.45)
  const one = await selected()
  await dragSelect(0.55, 0.6, 'Shift')
  const two = await selected()
  assert(one > 0 && two > one, `shift did not add (${one} to ${two})`)
  await dragSelect(0.55, 0.6, 'Control')
  assert.strictEqual(await selected(), one, 'ctrl did not remove')
  await page.keyboard.press('Control+d')
  ok('selections add up')

  // the vote is a link in the help menu: nothing pops up over the artwork
  await page.click('#helpMenu > summary')
  assert.strictEqual(await page.getAttribute('#voteLink', 'href'), 'vote/')
  assert(await page.locator('#voteLink').isVisible())
  ok('vote link')

  assert.deepStrictEqual(errors, [])
  await browser.close()
  server.close()
  console.log('all good')
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
