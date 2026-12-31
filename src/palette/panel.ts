/** The palette swatches. */

import { refresh } from '../convert/convert'
import { state } from '../state'
import { store } from '../storage/local-store'
import { $ } from '../ui/dom'
import { isPaidColor } from './palette'

export function renderPalette() {
  $('pal').innerHTML = state.paletteHex
    .map((hex, i) => {
      const owned = state.ownedColors.has(i)
      const classes = `${owned ? '' : 'off'}${i === state.currentColor ? ' cur' : ''}`
      const name = `#${hex}${isPaidColor(i) ? ', paid' : ''}${owned ? '' : ', off'}`
      return `<button type="button" data-i="${i}" class="${classes}" style="background:#${hex}" title="${name}. Double-click to turn it on or off" aria-label="${name}"></button>`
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
