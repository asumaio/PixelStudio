/** The export dialog, project buttons and "resume". */

import { countColors } from '../editor/stats'
import { currentPixels } from '../editor/view'
import { state } from '../state'
import { $ } from '../ui/dom'
import { translate } from '../ui/language'
import { artCanvas, saveBlob } from './download'
import { drawColorKey, drawNumbers, drawRulers } from './guide'
import { indexedPng } from './indexed-png'
import { database, openProject, projectData } from './project'
import { parsePlace, wplaceTemplate } from './wplace'

// the artwork as a PNG, or null when it is too large to build
async function pngBlob(scale: number) {
  if (state.artWidth * state.artHeight * scale * scale > 2e8) return null
  const file = await indexedPng(
    currentPixels(),
    state.artWidth,
    state.artHeight,
    state.paletteRgb,
    scale,
  )
  return new Blob([file], { type: 'image/png' })
}

const asDataUrl = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.readAsDataURL(blob)
  })

export function initExportMenu() {
  $('xPng').onclick = async () => {
    const scale = +$('scale').value
    const size = `${state.artWidth * scale}x${state.artHeight * scale}`
    saveBlob(await pngBlob(scale), `pixelstudio-${size}.png`)
  }
  $('xWplace').onclick = async () => {
    const origin = parsePlace($('wplacePlace').value)
    if (!origin) {
      return alert(translate('Paste a wplace link, or type: tile x, tile y, pixel x, pixel y.'))
    }
    const png = await pngBlob(1)
    if (!png) return alert(translate('Image too large for a template.'))
    const template = wplaceTemplate(
      'Pixel Studio',
      await asDataUrl(png),
      state.artWidth,
      state.artHeight,
      origin,
      crypto.randomUUID(),
    )
    saveBlob(new Blob([JSON.stringify(template)]), 'pixelstudio.wplace')
  }
  // a large image with coordinates, a number on every pixel and a colour key
  $('xGuide').onclick = () => {
    const cell = Math.floor(
      Math.min(
        24,
        8000 / Math.max(state.artWidth, state.artHeight),
        Math.sqrt(48e6 / (state.artWidth * state.artHeight)),
      ),
    )
    if (cell < 6)
      return alert(translate('Image too large for a guide. Crop it or reduce the size.'))
    const list = countColors()
    const numberOf = new Map(list.map(([color], i) => [color, i + 1]))
    const margin = 30
    const keyRows = Math.ceil(list.length / 6)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(state.artWidth * cell + margin, 720)
    canvas.height = state.artHeight * cell + margin + keyRows * 24 + 10
    const context = canvas.getContext('2d')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(artCanvas(cell), margin, margin)
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    if (cell >= 12) drawNumbers(context, numberOf, cell, margin)
    drawRulers(context, cell, margin)
    drawColorKey(context, list, state.artHeight * cell + margin + 10)
    canvas.toBlob((blob) => saveBlob(blob, `guide-${state.artWidth}x${state.artHeight}.png`))
  }
  $('xCsv').onclick = () => {
    const rows = countColors().map(([color, n], i) => `${i + 1},#${state.paletteHex[color]},${n}`)
    const csv = `number,colour,pixels\n${rows.join('\n')}`
    saveBlob(new Blob([csv], { type: 'text/csv' }), 'colours.csv')
  }
  // offer to resume the last project
  ;(async () => {
    try {
      const last = await database('readonly', (s) => s.get('last'))
      if (last && !state.sourceImage) {
        $('resume').hidden = false
        $('resume').onclick = (e) => {
          e.stopPropagation()
          openProject(new Blob([last as string]) as File)
        }
      }
    } catch {}
  })()
  $('saveP').onclick = () => {
    const blob = new Blob([projectData()], { type: 'application/json' })
    saveBlob(blob, 'pixelstudio-project.json')
  }
}
