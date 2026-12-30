/** The export dialog, project buttons and "resume". */

import { countColors } from '../editor/stats'
import { state } from '../state'
import { $ } from '../ui/dom'
import { artCanvas, saveBlob } from './download'
import { drawColorKey, drawNumbers, drawRulers } from './guide'
import { database, openProject, projectData } from './project'

export function initExportMenu() {
  $('xPng').onclick = () => {
    const scale = +$('scale').value
    artCanvas(scale).toBlob((blob) =>
      saveBlob(blob, `pixelstudio-${state.artWidth * scale}x${state.artHeight * scale}.png`),
    )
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
    if (cell < 6) return alert('Image too large for a guide. Crop it or reduce the size.')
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
