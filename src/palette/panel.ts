/** The palette swatches in the side panel. */

import { refresh } from '../convert/convert'
import { state } from '../state'
import { store } from '../storage/local-store'
import { $ } from '../ui/dom'
import { isPaidColor } from './palette'

export function renderPalette() {
  $('pal').innerHTML = state.paletteHex
    .map((hex, i) => {
      const classes = `${state.ownedColors.has(i) ? '' : 'off'}${i === state.currentColor ? ' cur' : ''}`
      const paid = isPaidColor(i)
        ? '<span style="color:#fff;text-shadow:0 0 2px #000">•</span>'
        : ''
      return `<button type="button" data-i="${i}" class="${classes}" style="background:#${hex}" title="#${hex}">${paid}</button>`
    })
    .join('')
}

export function setOwnedColors(colors: Set<number>) {
  state.ownedColors = colors
  store.set(`own_${state.gameId}`, [...colors])
  renderPalette()
  refresh()
}

export function toggleOwned(button) {
  const i = +button.dataset.i
  const colors = new Set(state.ownedColors)
  if (colors.has(i)) colors.delete(i)
  else colors.add(i)
  setOwnedColors(colors)
}
