/** Final check for lone pixels before exporting. */

import { ARTIST_PATTERNS } from '../dither/patterns'
import { imageSettings } from '../editor/area'
import { inside } from '../editor/history'
import { colorAt } from '../editor/view'
import { state } from '../state'
import { $ } from '../ui/dom'

// lone pixels (no neighbour of the same colour), outside dotted areas: [pixel, replacement]
export function findLonePixels() {
  const lone = []
  for (let i = 0; i < state.artWidth * state.artHeight; i++) {
    const color = colorAt(i)
    const x = i % state.artWidth
    const y = (i / state.artWidth) | 0
    const dotted =
      imageSettings().dither &&
      state.ditherMask[i] !== 2 &&
      (!ARTIST_PATTERNS[imageSettings().pattern] || state.conversion.shading?.level[i])
    if (color < 0 || state.ditherMask[i] === 1 || dotted) continue
    const around = {}
    let hasTwin = false
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dy && !dx) || !inside(x + dx, y + dy)) continue
        const other = colorAt(i + dy * state.artWidth + dx)
        if (other === color) hasTwin = true
        else if (other >= 0) around[other] = (around[other] || 0) + 1
      }
    }
    const best = Object.keys(around).sort((a, b) => around[b] - around[a])[0]
    if (!hasTwin && best !== undefined) lone.push([i, +best])
  }
  return lone
}

export function showCheckup() {
  const count = findLonePixels().length
  $('check').textContent = count
    ? `${count.toLocaleString('en')} lone pixels (sometimes highlights or details: check after cleaning).`
    : 'No lone pixels. Ready to paint.'
  $('polish').disabled = !count
}
