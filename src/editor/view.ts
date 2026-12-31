/** Drawing the artwork, comparison and overlays; zoom and pan. */

import { toImage } from '../convert/job'
import { autosave } from '../export/project'
import { state } from '../state'
import { textPixels } from '../text/text'
import { $ } from '../ui/dom'
import { artLayer, selectionLayer, view, viewContext } from './canvas'
import { originalAtArtSize } from './original'
import { showStats } from './stats'

// colour of pixel i: the hand edit if there is one
export const colorAt = (i: number) => (state.edits.has(i) ? state.edits.get(i) : state.rendered[i])

// the whole artwork with the hand edits applied
export function currentPixels() {
  const pixels = state.rendered.slice()
  for (const [i, color] of state.edits) pixels[i] = color
  return pixels
}

// call after the artwork changed
export function paint() {
  autosave()
  const image = toImage(currentPixels(), state.artWidth, state.artHeight, state.highlightedColor)
  artLayer.getContext('2d').putImageData(image, 0, 0)
  clearTimeout(state.statsTimer)
  state.statsTimer = window.setTimeout(showStats, state.currentStroke ? 250 : 0)
  draw()
}

// redraws the canvas: artwork, comparison, overlays
export function draw() {
  const ratio = devicePixelRatio || 1
  const size = view.getBoundingClientRect()
  const pixelWidth = Math.round(size.width * ratio)
  const pixelHeight = Math.round(size.height * ratio)
  if (view.width !== pixelWidth || view.height !== pixelHeight) {
    view.width = pixelWidth
    view.height = pixelHeight
  }
  viewContext.setTransform(ratio, 0, 0, ratio, 0, 0)
  viewContext.clearRect(0, 0, size.width, size.height)
  if (!state.rendered) return
  $('zl').textContent = `${Math.round(state.zoom * 100)}%`
  viewContext.imageSmoothingEnabled = false
  viewContext.drawImage(
    artLayer,
    state.panX,
    state.panY,
    state.artWidth * state.zoom,
    state.artHeight * state.zoom,
  )
  if (state.showOriginal || state.showSplit) drawComparison(size)
  drawGhost()
  if (state.showGrid && state.zoom >= 8) drawGrid(size)
  drawOverlays()
}

// fills the screen square of artwork pixel i
function fillCell(i: number) {
  const x = state.panX + (i % state.artWidth) * state.zoom
  const y = state.panY + ((i / state.artWidth) | 0) * state.zoom
  viewContext.fillRect(x, y, Math.ceil(state.zoom), Math.ceil(state.zoom))
}

// the original image over the left part (or the whole artwork)
function drawComparison(size: DOMRect) {
  const cut = state.showOriginal ? size.width : size.width * state.splitAt
  viewContext.save()
  viewContext.beginPath()
  viewContext.rect(0, 0, cut, size.height)
  viewContext.clip()
  viewContext.clearRect(
    state.panX,
    state.panY,
    state.artWidth * state.zoom,
    state.artHeight * state.zoom,
  )
  // no smoothing: one pixel of the original for each pixel of the artwork
  viewContext.imageSmoothingEnabled = false
  viewContext.drawImage(
    originalAtArtSize(),
    state.panX,
    state.panY,
    state.artWidth * state.zoom,
    state.artHeight * state.zoom,
  )
  viewContext.restore()
  if (state.showOriginal) return
  // the divider and its handle
  viewContext.fillStyle = '#fff'
  viewContext.fillRect(cut - 1, 0, 2, size.height)
  viewContext.beginPath()
  viewContext.arc(cut, size.height / 2, 9, 0, 7)
  viewContext.fill()
}

// what the current tool would paint
function drawGhost() {
  const pixels = state.tool === 'text' ? textPixels() : state.preview
  if (!pixels) return
  viewContext.fillStyle = `#${state.paletteHex[state.currentColor]}`
  for (const i of pixels) fillCell(i)
}

// a line per pixel and a stronger one every 10
function drawGrid(size: DOMRect) {
  for (const [step, style] of <[number, string][]>[
    [1, '#0003'],
    [10, '#ff3df580'],
  ]) {
    viewContext.strokeStyle = style
    viewContext.beginPath()
    const firstX = Math.max(0, Math.floor(-state.panX / state.zoom / step) * step)
    const firstY = Math.max(0, Math.floor(-state.panY / state.zoom / step) * step)
    for (
      let x = firstX;
      x <= Math.min(state.artWidth, (size.width - state.panX) / state.zoom);
      x += step
    ) {
      viewContext.moveTo(state.panX + x * state.zoom, Math.max(0, state.panY))
      viewContext.lineTo(
        state.panX + x * state.zoom,
        Math.min(size.height, state.panY + state.artHeight * state.zoom),
      )
    }
    for (
      let y = firstY;
      y <= Math.min(state.artHeight, (size.height - state.panY) / state.zoom);
      y += step
    ) {
      viewContext.moveTo(Math.max(0, state.panX), state.panY + y * state.zoom)
      viewContext.lineTo(
        Math.min(size.width, state.panX + state.artWidth * state.zoom),
        state.panY + y * state.zoom,
      )
    }
    viewContext.stroke()
  }
}

// dithering areas, selection, lasso and crop rectangle
function drawOverlays() {
  if (state.tool === 'dither' && state.ditherMask) {
    for (let i = 0; i < state.ditherMask.length; i++) {
      if (!state.ditherMask[i]) continue
      viewContext.fillStyle = state.ditherMask[i] === 1 ? '#ff5d8f38' : '#4c9bf038'
      fillCell(i)
    }
  }
  if (state.selection && selectionLayer.width === state.artWidth) {
    viewContext.imageSmoothingEnabled = false
    viewContext.drawImage(
      selectionLayer,
      state.panX,
      state.panY,
      state.artWidth * state.zoom,
      state.artHeight * state.zoom,
    )
  }
  if (state.selectionDrag) {
    const [a, b] = state.selectionDrag
    viewContext.strokeStyle = '#4c8dff'
    viewContext.strokeRect(
      state.panX + Math.min(a[0], b[0]) * state.zoom,
      state.panY + Math.min(a[1], b[1]) * state.zoom,
      (Math.abs(a[0] - b[0]) + 1) * state.zoom,
      (Math.abs(a[1] - b[1]) + 1) * state.zoom,
    )
  }
  if (state.lassoPoints) {
    viewContext.strokeStyle = '#4c8dff'
    viewContext.beginPath()
    state.lassoPoints.forEach(([x, y], i) => {
      viewContext[i ? 'lineTo' : 'moveTo'](
        state.panX + (x + 0.5) * state.zoom,
        state.panY + (y + 0.5) * state.zoom,
      )
    })
    viewContext.stroke()
  }
  if (state.cropBox) {
    const [a, b] = state.cropBox
    viewContext.strokeStyle = '#4c8dff'
    viewContext.lineWidth = 2
    viewContext.setLineDash([6, 4])
    viewContext.strokeRect(
      state.panX + a[0] * state.zoom,
      state.panY + a[1] * state.zoom,
      (b[0] - a[0]) * state.zoom,
      (b[1] - a[1]) * state.zoom,
    )
    viewContext.setLineDash([])
    viewContext.lineWidth = 1
  }
}

// room left around a fitted artwork, so that the buttons over the canvas do not cover it
function margins() {
  const options = $('opts').hidden ? 0 : $('opts').offsetHeight + 16
  const phone = document.body.classList.contains('phone')
  return { top: Math.max(phone ? 12 : 48, options), bottom: phone ? 64 : 56, side: phone ? 12 : 24 }
}

// fit the artwork to the screen
export function fit() {
  state.fitted = true
  if (!state.rendered) return draw()
  const size = view.getBoundingClientRect()
  const { top, bottom, side } = margins()
  const width = Math.max(1, size.width - side * 2)
  const height = Math.max(1, size.height - top - bottom)
  state.zoom = Math.max(0.02, Math.min(width / state.artWidth, height / state.artHeight))
  state.panX = (size.width - state.artWidth * state.zoom) / 2
  state.panY = top + (height - state.artHeight * state.zoom) / 2
  draw()
}

// the canvas changed size: a zoomed artwork stays where it is
export function resized() {
  if (state.fitted) fit()
  else draw()
}

// zoom keeping the point (x, y) of the screen still (the centre by default)
export function zoomAt(factor: number, x?: number, y?: number) {
  const size = view.getBoundingClientRect()
  x ??= size.width / 2
  y ??= size.height / 2
  const next = Math.max(0.02, Math.min(80, state.zoom * factor))
  state.panX = x - ((x - state.panX) * next) / state.zoom
  state.panY = y - ((y - state.panY) * next) / state.zoom
  state.zoom = next
  state.fitted = false
  draw()
}
