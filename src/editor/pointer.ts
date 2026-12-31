/** Mouse, pen and wheel on the canvas. */

import { state } from '../state'
import type { Cell } from '../types'
import { panelNote } from '../ui/panels'
import { prefs } from '../ui/prefs'
import { view } from './canvas'
import { crop } from './crop'
import { beginStroke, commitStroke, inside, setPixel } from './history'
import {
  type Combine,
  colorSelection,
  combineMode,
  polygonSelection,
  rectSelection,
  selectArea,
} from './selection'
import { brushDots, brushLine, floodFill, shapePixels } from './shapes'
import { setColor, setTool } from './toolbar'
import { fingerDown, fingerMove, fingerUp } from './touch'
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
    panelNote('size', '')
    return
  }
  const color = colorAt(y * state.artWidth + x)
  const hex = color >= 0 ? ` · #${state.paletteHex[color]}` : ''
  panelNote('size', `x ${x} · y ${y}${hex}`)
}

// tools that act once, where the pointer is
const TAP_TOOLS = ['fill', 'wand', 'pick']

function useTapTool([x, y]: Cell, mode: Combine) {
  if (!inside(x, y)) return
  const i = y * state.artWidth + x
  if (state.tool === 'pick') {
    if (colorAt(i) >= 0) {
      setColor(colorAt(i))
      setTool('pen')
    }
    return
  }
  if (state.tool === 'wand') {
    selectArea(colorSelection(i), mode)
    return
  }
  beginStroke()
  floodFill(i, state.currentColor)
  commitStroke()
  paint()
}

export function initPointer() {
  // on a touch screen a tap tool waits for the finger to lift: a second one may be coming
  let waitingTap: Cell | null = null
  // whether the keys held when the drag began add to the selection or take from it
  let mode: Combine = 'replace'

  view.onpointerdown = (e) => {
    if (!state.rendered) return
    view.setPointerCapture(e.pointerId)
    if (fingerDown(e)) {
      waitingTap = null
      return
    }
    const [screenX] = pointerPosition(e)
    if (
      state.showSplit &&
      Math.abs(screenX - view.clientWidth * state.splitAt) < (e.pointerType === 'touch' ? 28 : 14)
    ) {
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
    mode = combineMode(e)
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
        beginStroke()
        state.lastCell = cell
        brushLine(cell, cell)
        paint()
        return
      case 'dither':
        beginStroke()
        state.lastDab = cell
        brushDots(cell, cell)
        return
    }
    if (!TAP_TOOLS.includes(state.tool)) return
    if (e.pointerType === 'touch') waitingTap = cell
    else useTapTool(cell, mode)
  }
  view.onpointermove = (e) => {
    if (!state.rendered || fingerMove(e)) return
    const cell = pointerCell(e)
    const [x, y] = cell
    showPosition(x, y)
    if (state.draggingSplit) {
      state.splitAt = Math.max(0, Math.min(1, pointerPosition(e)[0] / view.clientWidth))
      draw()
    } else if (state.panDrag) {
      state.panX = e.clientX - state.panDrag[0]
      state.panY = e.clientY - state.panDrag[1]
      state.fitted = false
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
  view.onpointerup = view.onpointercancel = (e) => {
    if (fingerUp(e)) return
    if (waitingTap && e.type === 'pointerup') useTapTool(waitingTap, mode)
    waitingTap = null
    if (state.lassoPoints) {
      const points = state.lassoPoints
      state.lassoPoints = null
      selectArea(points.length > 2 ? polygonSelection(points) : null, mode)
    } else if (state.dragStart && state.tool === 'select') {
      const corners = state.selectionDrag
      state.selectionDrag = null
      selectArea(corners ? rectSelection(...corners) : null, mode)
    } else if (state.dragStart && state.tool === 'crop' && state.cropBox) {
      crop(...state.cropBox)
    } else if (state.dragStart && state.preview) {
      beginStroke()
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
  // the browser must not read a fast stroke as a page swipe: it would swallow the next tap
  for (const type of ['touchstart', 'touchmove', 'touchend']) {
    view.addEventListener(type, (e) => e.preventDefault(), { passive: false })
  }
  view.oncontextmenu = (e) => e.preventDefault()
  view.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      // pinching on a touchpad arrives as a wheel with Ctrl
      if (prefs.wheelZoom || e.ctrlKey) {
        zoomAt(Math.exp(-e.deltaY * 0.0015), ...pointerPosition(e))
        return
      }
      state.panX -= e.deltaX
      state.panY -= e.deltaY
      state.fitted = false
      draw()
    },
    { passive: false },
  )
}
