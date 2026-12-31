/** Selection and what can be done with it. */

import type { ConvertResult } from '../../engine/types'
import { applyBackgroundAndBorder, conversionInfo, createJob } from '../convert/job'
import { runSelection } from '../convert/runner'
import { applyDithering } from '../dither/apply'
import { state } from '../state'
import type { Cell } from '../types'
import { $ } from '../ui/dom'
import { closeArea, imageSettings, openArea } from './area'
import { selectionLayer } from './canvas'
import { beginStroke, commitStroke, inside, setPixel } from './history'
import { sameColorPixels } from './shapes'
import { renderToolOptions } from './toolbar'
import { colorAt, draw, paint } from './view'

// with `keepSettings`, the same selection grew or shrank: the panel stays as it is
export function setSelection(mask: Uint8Array, keepSettings = false) {
  const selected = mask?.some((v: number) => v) ? mask : null
  if (!selected || !keepSettings) closeArea()
  state.selection = selected
  if (selected) {
    if (!state.imageKept) openArea()
    drawSelectionLayer()
  }
  renderToolOptions()
  draw()
}

export type Combine = 'replace' | 'add' | 'remove'

// Shift adds to the selection, Ctrl (Cmd on a Mac) takes away from it
export function combineMode(e: MouseEvent): Combine {
  if (e.shiftKey) return 'add'
  return e.ctrlKey || e.metaKey ? 'remove' : 'replace'
}

// what a selection tool picked; `area` is null after a click that picked nothing
export function selectArea(area: Uint8Array | null, mode: Combine) {
  if (mode === 'replace') return setSelection(area)
  if (!area) return draw()
  const current = state.selection ?? new Uint8Array(area.length)
  const combined = current.map((v, i) => (area[i] ? +(mode === 'add') : v))
  setSelection(combined, true)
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

// convert again with the panel's settings and keep only the selected pixels
function restyleSelection() {
  if (!state.selection) return
  const width = state.artWidth
  const height = state.artHeight
  const area = state.selection
  const used = { ...state.settings }
  // background removal and border stay as they are in the rest of the image
  const { removeBackground, border, borderColor } = imageSettings()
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
        { ...used, removeBackground, border, borderColor },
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

export function scheduleArea() {
  clearTimeout(state.areaTimer)
  state.areaTimer = window.setTimeout(restyleSelection, 200)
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

// [button id, label, action]; colours, method and shading are in the Convert panel
const SELECTION_BUTTONS: [string, string, () => void][] = [
  ['sSmooth', 'Smooth', smoothSelection],
  ['sFill', 'Paint', () => editSelection((i: number) => setPixel(i, state.currentColor))],
  ['sDel', 'Erase', () => editSelection((i: number) => setPixel(i, -1))],
  ['sInv', 'Invert', () => setSelection(state.selection.map((v) => 1 - v))],
  ['sNone', 'Deselect (Ctrl+D)', () => setSelection(null)],
]

export function selectionOptions() {
  if (!state.selection) {
    const how = { wand: 'Click an area to select it.', lasso: 'Draw around the area.' }
    return `${how[state.tool] ?? 'Drag to select an area.'} Shift adds, Ctrl removes.`
  }
  return SELECTION_BUTTONS.map(
    ([id, text]) => `<button type="button" id="${id}">${text}</button>`,
  ).join('')
}

export function bindSelectionOptions() {
  for (const [id, , action] of SELECTION_BUTTONS) {
    if ($(id)) $(id).onclick = action
  }
}
