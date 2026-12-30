/** Mouse, pen and wheel on the canvas. */

import { state } from '../state'
import type { Cell } from '../types'
import { $ } from '../ui/dom'
import { view } from './canvas'
import { crop } from './crop'
import { commitStroke, inside, setPixel } from './history'
import { polygonSelection, rectSelection, setSelection } from './selection'
import { brushDots, brushLine, floodFill, shapePixels } from './shapes'
import { setColor, setTool } from './toolbar'
import { colorAt, draw, paint, zoomAt } from './view'

// pointer position on the canvas, in screen pixels
function pointerPosition(e: MouseEvent): Cell {
  const size = view.getBoundingClientRect()
  return [e.clientX - size.left, e.clientY - size.top]
}

// pointer position in artwork pixels
function pointerCell(e: MouseEvent): Cell {
  const [x, y] = pointerPosition(e)
  return [Math.floor((x - state.panX) / state.zoom), Math.floor((y - state.panY) / state.zoom)]
}

const clampToArt = (x: number, y: number): Cell => [
  Math.max(0, Math.min(state.artWidth, x)),
  Math.max(0, Math.min(state.artHeight, y)),
]

function showPosition(x: number, y: number) {
  if (!inside(x, y)) {
    $('pos').textContent = ''
    return
  }
  const color = colorAt(y * state.artWidth + x)
  const hex = color >= 0 ? ` · #${state.paletteHex[color]}` : ''
  $('pos').textContent = `x ${x} · y ${y}${hex}`
}

export function initPointer() {
  view.onpointerdown = (e) => {
    if (!state.rendered) return
    view.setPointerCapture(e.pointerId)
    const [screenX] = pointerPosition(e)
    if (state.showSplit && Math.abs(screenX - view.clientWidth * state.splitAt) < 14) {
      state.draggingSplit = true
      return
    }
    // middle and right buttons always move the view
    if (state.tool === 'pan' || e.button || state.spaceHeld) {
      state.panDrag = [e.clientX - state.panX, e.clientY - state.panY]
      return
    }
    const cell = pointerCell(e)
    const [x, y] = cell
    switch (state.tool) {
      case 'text':
        state.textDrag = [x - state.textX, y - state.textY]
        return
      case 'select':
        state.dragStart = cell
        return
      case 'lasso':
        state.lassoPoints = [cell]
        return
      case 'crop':
        state.dragStart = clampToArt(x, y)
        return
      case 'line':
      case 'rect':
      case 'oval':
        state.dragStart = cell
        state.preview = shapePixels(cell, cell)
        draw()
        return
      case 'pen':
      case 'erase':
        state.currentStroke = new Map()
        state.lastCell = cell
        brushLine(cell, cell)
        paint()
        return
      case 'dither':
        state.lastDab = cell
        brushDots(cell, cell)
        return
    }
    if (!inside(x, y)) return
    const i = y * state.artWidth + x
    if (state.tool === 'pick') {
      if (colorAt(i) >= 0) {
        setColor(colorAt(i))
        setTool('pen')
      }
      return
    }
    state.currentStroke = new Map()
    floodFill(i, state.tool === 'wand' ? -1 : state.currentColor)
    commitStroke()
    paint()
  }
  view.onpointermove = (e) => {
    if (!state.rendered) return
    const cell = pointerCell(e)
    const [x, y] = cell
    showPosition(x, y)
    if (state.draggingSplit) {
      state.splitAt = Math.max(0, Math.min(1, pointerPosition(e)[0] / view.clientWidth))
      draw()
    } else if (state.panDrag) {
      state.panX = e.clientX - state.panDrag[0]
      state.panY = e.clientY - state.panDrag[1]
      draw()
    } else if (state.textDrag) {
      state.textX = x - state.textDrag[0]
      state.textY = y - state.textDrag[1]
      draw()
    } else if (state.lassoPoints) {
      state.lassoPoints.push(cell)
      draw()
    } else if (state.dragStart && state.tool === 'select') {
      state.preview = null
      state.selectionDrag = [state.dragStart, cell]
      draw()
    } else if (state.dragStart && state.tool === 'crop') {
      state.cropBox = [state.dragStart, clampToArt(x, y)]
      draw()
    } else if (state.lastDab) {
      brushDots(state.lastDab, cell)
      state.lastDab = cell
    } else if (state.dragStart) {
      state.preview = shapePixels(state.dragStart, cell)
      draw()
    } else if (state.currentStroke) {
      brushLine(state.lastCell, cell)
      state.lastCell = cell
      paint()
    }
  }
  view.onpointerup = view.onpointercancel = () => {
    if (state.lassoPoints) {
      const points = state.lassoPoints
      state.lassoPoints = null
      setSelection(points.length > 2 ? polygonSelection(points) : null)
    } else if (state.dragStart && state.tool === 'select') {
      const corners = state.selectionDrag
      state.selectionDrag = null
      setSelection(corners ? rectSelection(...corners) : null)
    } else if (state.dragStart && state.tool === 'crop' && state.cropBox) {
      crop(...state.cropBox)
    } else if (state.dragStart && state.preview) {
      state.currentStroke = new Map()
      for (const i of state.preview) setPixel(i, state.currentColor)
      commitStroke()
      state.preview = null
      paint()
    }
    const wasPainting = !!state.currentStroke
    state.panDrag = state.dragStart = state.textDrag = state.cropBox = state.lastDab = null
    state.draggingSplit = false
    commitStroke()
    if (wasPainting) paint()
    else draw()
  }
  view.oncontextmenu = (e) => e.preventDefault()
  view.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoomAt(Math.exp(-e.deltaY * 0.0015), ...pointerPosition(e))
    },
    { passive: false },
  )
}
