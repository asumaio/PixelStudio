/** Strokes, undo and redo. */
import type { Changes } from '../state'
import { state } from '../state'
import { showStep } from '../ui/dom'
import { colorAt, paint } from './view'

// paints one pixel as part of the current stroke
export function setPixel(i: number, color: number) {
  if ((state.selection && !state.selection[i]) || colorAt(i) === color) return
  if (!state.currentStroke.has(i)) state.currentStroke.set(i, state.edits.get(i))
  state.edits.set(i, color)
}

// ends the current stroke, making it one undo step
export function commitStroke() {
  if (state.currentStroke?.size) {
    showStep(3)
    state.undoStack.push(state.currentStroke)
    if (state.undoStack.length > 100) state.undoStack.shift()
    state.redoStack = []
  }
  state.currentStroke = null
}

// moves one step from the undo stack to the redo stack or back
export function applyHistory(from: Changes[], to: Changes[]) {
  const changes = from.pop()
  if (!changes) return
  const inverse = new Map()
  for (const [i, value] of changes) {
    inverse.set(i, state.edits.get(i))
    if (value === undefined) state.edits.delete(i)
    else state.edits.set(i, value)
  }
  to.push(inverse)
  paint()
}

export const inside = (x: number, y: number) =>
  x >= 0 && y >= 0 && x < state.artWidth && y < state.artHeight
