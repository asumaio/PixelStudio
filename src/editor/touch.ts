/** Two fingers on the artwork: pinch to zoom, drag to move. */

import { state } from '../state'
import type { Cell } from '../types'
import { view } from './canvas'
import { cancelStroke } from './history'
import { draw, zoomAt } from './view'

const fingers = new Map<number, Cell>()
let pinching = false

const onCanvas = (e: PointerEvent): Cell => {
  const size = view.getBoundingClientRect()
  return [e.clientX - size.left, e.clientY - size.top]
}

// the point between the first two fingers, and how far apart they are
function spread() {
  const [a, b] = [...fingers.values()]
  return {
    x: (a[0] + b[0]) / 2,
    y: (a[1] + b[1]) / 2,
    distance: Math.hypot(a[0] - b[0], a[1] - b[1]),
  }
}

// forgets what the first finger had started: it was the beginning of a gesture
function abandonAction() {
  cancelStroke()
  state.panDrag = state.dragStart = state.textDrag = state.lastDab = null
  state.lassoPoints = state.selectionDrag = state.cropBox = state.preview = null
  state.draggingSplit = false
  draw()
}

// Each function returns true when the event belongs to a gesture and no tool may use it.

export function fingerDown(e: PointerEvent) {
  if (e.pointerType !== 'touch') return false
  fingers.set(e.pointerId, onCanvas(e))
  if (fingers.size < 2) return pinching
  if (!pinching) abandonAction()
  pinching = true
  return true
}

export function fingerMove(e: PointerEvent) {
  if (!fingers.has(e.pointerId)) return false
  if (!pinching) return false
  if (fingers.size < 2) return true
  const before = spread()
  fingers.set(e.pointerId, onCanvas(e))
  const after = spread()
  state.panX += after.x - before.x
  state.panY += after.y - before.y
  zoomAt(after.distance / (before.distance || 1), after.x, after.y)
  return true
}

export function fingerUp(e: PointerEvent) {
  if (!fingers.delete(e.pointerId) || !pinching) return false
  pinching = fingers.size > 0
  return true
}
