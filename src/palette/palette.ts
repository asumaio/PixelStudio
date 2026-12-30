/** The palette of the current game. */

import { refresh } from '../convert/convert'
import { setColor } from '../editor/toolbar'
import type { Rgb } from '../engine/types'
import { state } from '../state'
import { store } from '../storage/local-store'
import { $, showSliderValue } from '../ui/dom'
import { GAMES } from './games'
import { renderPalette } from './panel'

// palette indices the person can use
const rgbOf = (h) => [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16))

export function setGame(id: string) {
  state.gameId = id
  store.set('game', id)
  $('game').value = id
  state.paletteHex = GAMES[id].hex
  state.paletteRgb = state.paletteHex.map(rgbOf) as Rgb[]
  const saved = store.get(`own_${id}`)
  state.ownedColors = new Set(saved || state.paletteHex.map((_, i) => i))
  $('free').hidden = !GAMES[id].free
  $('customBox').hidden = id !== 'custom'
  $('cool').value = GAMES[id].cool
  showSliderValue('cool')
  state.currentColor = darkestColor()
  state.edits.clear()
  state.undoStack = []
  state.redoStack = []
  state.rendered = null
  state.highlightedColor = -1
  renderPalette()
  setColor(state.currentColor)
  refresh()
}

const darkestColor = () => {
  const brightness = (i: number) =>
    state.paletteRgb[i][0] + state.paletteRgb[i][1] + state.paletteRgb[i][2]
  return state.paletteRgb.reduce((best, _, i) => (brightness(i) < brightness(best) ? i : best), 0)
}

// the colour of `candidates` closest to an RGB value
export const nearest = (rgb: number[], candidates: number[]) => {
  const distance = (k: number) =>
    state.paletteRgb[k].reduce((sum, v, c) => sum + (v - rgb[c]) ** 2, 0)
  return candidates.reduce(
    (best, k: number) => (distance(k) < distance(best) ? k : best),
    candidates[0],
  )
}

// palette indices of the colours the person has
export const activeColors = () =>
  state.paletteHex.map((_, i) => i).filter((i) => state.ownedColors.has(i))

// paid colours of the game are marked with a dot
export const isPaidColor = (k: number) => GAMES[state.gameId].free && k >= GAMES[state.gameId].free
