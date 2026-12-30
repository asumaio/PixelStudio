/** Selection and what can be done with it. */

import { applyBackgroundAndBorder, conversionInfo, createJob } from '../convert/job'
import { runSelection } from '../convert/runner'
import { applyDithering, redither } from '../dither/apply'
import type { ConvertResult } from '../engine/types'
import { PRESETS, SLIDERS_BY_PATH } from '../settings/presets'
import { styleSettings, withKeptChoices } from '../settings/style-cards'
import { currentPath } from '../settings/visibility'
import { state } from '../state'
import type { Cell } from '../types'
import { $ } from '../ui/dom'
import { selectionLayer } from './canvas'
import { beginStroke, commitStroke, inside, setDots, setPixel } from './history'
import { sameColorPixels } from './shapes'
import { renderToolOptions } from './toolbar'
import { colorAt, draw, paint } from './view'

export function setSelection(mask: Uint8Array) {
  state.selection = mask?.some((v: number) => v) ? mask : null
  state.selectionAdjust = null
  if (state.selection) drawSelectionLayer()
  renderToolOptions()
  draw()
}

// dashed outline around the selection and a shade outside it
function drawSelectionLayer() {
  selectionLayer.width = state.artWidth
  selectionLayer.height = state.artHeight
  const image = new ImageData(state.artWidth, state.artHeight)
  for (let i = 0; i < state.artWidth * state.artHeight; i++) {
    const x = i % state.artWidth
    const y = (i / state.artWidth) | 0
    const edge =
      state.selection[i] &&
      (!x ||
        !y ||
        x === state.artWidth - 1 ||
        y === state.artHeight - 1 ||
        !state.selection[i - 1] ||
        !state.selection[i + 1] ||
        !state.selection[i - state.artWidth] ||
        !state.selection[i + state.artWidth])
    let rgba = state.selection[i] ? [0, 0, 0, 0] : [0, 0, 0, 70]
    if (edge) rgba = (x + y) & 2 ? [255, 255, 255, 255] : [0, 0, 0, 255]
    image.data.set(rgba, i * 4)
  }
  selectionLayer.getContext('2d').putImageData(image, 0, 0)
}

// the wand: selects an area of one colour
export function colorSelection(start: number) {
  const mask = new Uint8Array(state.artWidth * state.artHeight)
  for (const i of sameColorPixels(start)) mask[i] = 1
  return mask
}

export function rectSelection(a: Cell, b: Cell) {
  const mask = new Uint8Array(state.artWidth * state.artHeight)
  const yEnd = Math.min(state.artHeight - 1, Math.max(a[1], b[1]))
  const xEnd = Math.min(state.artWidth - 1, Math.max(a[0], b[0]))
  for (let y = Math.max(0, Math.min(a[1], b[1])); y <= yEnd; y++) {
    for (let x = Math.max(0, Math.min(a[0], b[0])); x <= xEnd; x++) mask[y * state.artWidth + x] = 1
  }
  return mask
}

export function polygonSelection(points: Cell[]) {
  const canvas = document.createElement('canvas')
  canvas.width = state.artWidth
  canvas.height = state.artHeight
  const context = canvas.getContext('2d')
  context.beginPath()
  points.forEach(([x, y]: number[], i: number) =>
    context[i ? 'lineTo' : 'moveTo'](x + 0.5, y + 0.5),
  )
  context.fill()
  const { data } = context.getImageData(0, 0, state.artWidth, state.artHeight)
  return Uint8Array.from({ length: state.artWidth * state.artHeight }, (_, i) =>
    data[i * 4 + 3] > 127 ? 1 : 0,
  )
}

const forEachSelected = (action) => {
  for (let i = 0; i < state.artWidth * state.artHeight; i++) if (state.selection[i]) action(i)
}

// paint the selected pixels as one undo step
function editSelection(action) {
  beginStroke()
  forEachSelected(action)
  commitStroke()
  paint()
}

// convert again with other settings and keep only the selected pixels
function restyleSelection(used) {
  if (!state.selection) return
  const width = state.artWidth
  const height = state.artHeight
  const area = state.selection
  const { paletteIds, request } = createJob(width, height, used)
  $('busy').hidden = false
  runSelection(
    request,
    (result: ConvertResult) => {
      $('busy').hidden = true
      // the artwork or the selection changed meanwhile
      if (width !== state.artWidth || height !== state.artHeight || area !== state.selection) return
      const solid = applyBackgroundAndBorder(
        result.indices,
        width,
        height,
        { ...used, removeBackground: 0, border: 0 },
        paletteIds,
      )
      const info = conversionInfo(result, solid, paletteIds)
      const restyled = applyDithering(solid, info, width, used, state.ditherMask)
      editSelection((i: number) => setPixel(i, restyled[i]))
    },
    () => {
      $('busy').hidden = true
    },
  )
}

// add `amount` to one setting, for the selected area only
function adjustSelection(key: string, amount: number) {
  state.selectionAdjust ??= {
    brightness: 0,
    contrast: 0,
    saturation: 0,
    grayscale: 0,
    evenAreas: 0,
  }
  state.selectionAdjust[key] += amount
  const used = { ...state.settings }
  for (const name in state.selectionAdjust) {
    used[name] = Math.max(0, used[name] + state.selectionAdjust[name])
  }
  used.grayscale = Math.min(100, used.grayscale)
  used.evenAreas = Math.min(10, used.evenAreas)
  restyleSelection(used)
}

// each pixel takes the colour most of its 3x3 neighbourhood has
function smoothSelection() {
  editSelection((i: number) => {
    const x = i % state.artWidth
    const y = (i / state.artWidth) | 0
    const votes = {}
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!inside(x + dx, y + dy)) continue
        const color = colorAt(i + dy * state.artWidth + dx)
        votes[color] = (votes[color] || 0) + 1
      }
    }
    const best = Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0]
    if (votes[best] >= 5) setPixel(i, +best)
  })
}

function setSelectionDots(value: number) {
  beginStroke()
  forEachSelected((i: number) => setDots(i, value))
  commitStroke()
  redither()
}

// [button id, label, action]
const SELECTION_BUTTONS: [string, string, () => void][] = [
  ['sBri', 'Lighten', () => adjustSelection('brightness', 15)],
  ['sDark', 'Darken', () => adjustSelection('brightness', -15)],
  ['sSat', '+ Colour', () => adjustSelection('saturation', 30)],
  ['sDes', '− Colour', () => adjustSelection('saturation', -30)],
  ['sCon', 'Contrast', () => adjustSelection('contrast', 20)],
  ['sGray', 'B/W', () => adjustSelection('grayscale', 100)],
  ['sSimp', 'Simplify', () => adjustSelection('evenAreas', 3)],
  ['sSmooth', 'Smooth', smoothSelection],
  ['sDot', 'Add dots', () => setSelectionDots(1)],
  ['sNoDot', 'Remove dots', () => setSelectionDots(2)],
  ['sFill', 'Paint', () => editSelection((i: number) => setPixel(i, state.currentColor))],
  ['sDel', 'Erase', () => editSelection((i: number) => setPixel(i, -1))],
  ['sInv', 'Invert', () => setSelection(state.selection.map((v) => 1 - v))],
  ['sNone', 'Deselect (Ctrl+D)', () => setSelection(null)],
]

export function selectionOptions() {
  if (!state.selection) {
    if (state.tool === 'wand') return 'Click an area to select it.'
    return state.tool === 'lasso' ? 'Draw around the area.' : 'Drag to select an area.'
  }
  // Simplify merges areas, which only some conversion paths do
  const simplifies = SLIDERS_BY_PATH[currentPath()].includes('evenAreas')
  const buttons = SELECTION_BUTTONS.filter(([id]) => id !== 'sSimp' || simplifies).map(
    ([id, text]) => `<button type="button" id="${id}">${text}</button>`,
  )
  const styles = PRESETS.filter((p) => p.settings).map(
    (p) => `<option value="${p.id}">${p.name}</option>`,
  )
  return (
    buttons.join('') +
    `<select id="sStyle"><option value="">Apply style…</option>${styles.join('')}</select>`
  )
}

export function bindSelectionOptions() {
  for (const [id, , action] of SELECTION_BUTTONS) {
    if ($(id)) $(id).onclick = action
  }
  $('sStyle').onchange = (e) => {
    if ((e.target as HTMLInputElement).value)
      restyleSelection(withKeptChoices(styleSettings((e.target as HTMLInputElement).value)))
    ;(e.target as HTMLInputElement).value = ''
  }
}
