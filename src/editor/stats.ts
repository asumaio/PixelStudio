/** Colour counts and painting time. */

import { isPaidColor } from '../palette/palette'
import { state } from '../state'
import { $ } from '../ui/dom'
import { panelNote } from '../ui/panels'
import { colorAt } from './view'

// [colour, number of pixels], most used first
export function countColors() {
  const used = new Int32Array(state.paletteHex.length)
  for (let i = 0; i < state.artWidth * state.artHeight; i++) {
    const color = colorAt(i)
    if (color >= 0) used[color]++
  }
  return [...used.entries()].filter(([, n]) => n).sort((a, b) => b[1] - a[1])
}

function formatDuration(seconds: number) {
  if (seconds < 3600) return `${Math.ceil(seconds / 60)} min`
  if (seconds < 172800) return `${(seconds / 3600).toFixed(1)} h`
  return `${(seconds / 86400).toFixed(1)} days`
}

export function showStats() {
  if (!state.rendered) return
  const list = countColors()
  const total = list.reduce((sum, [, n]) => sum + n, 0)
  $('used').innerHTML =
    list
      .map(([k, n]) => {
        const hex = state.paletteHex[k]
        const paid = isPaidColor(k) ? ' <small>paid</small>' : ''
        return `<div class="used${k === state.highlightedColor ? ' on' : ''}" data-k="${k}"><i style="background:#${hex}"></i>#${hex}${paid}<span>${n.toLocaleString('en')}</span></div>`
      })
      .join('') || '–'
  $('sizeInfo').textContent = `${total.toLocaleString('en')} to paint`
  $('sPx').textContent = String(total.toLocaleString('en'))
  $('sTime').textContent = String(formatDuration((total * +$('cool').value) / +$('team').value))
  panelNote('palette', `${list.length} colours used`)
  panelNote('used', String(list.length))
}
