/** Strokes, undo and redo. */
import { redither } from '../dither/apply'
import type { Step } from '../state'
import { state } from '../state'
import { showStep } from '../ui/dom'
import { colorAt, paint } from './view'

export function beginStroke() {
  state.currentStroke = { pixels: new Map(), dots: new Map() }
}

// paints one pixel as part of the current stroke
export function setPixel(i: number, color: number) {
  if ((state.selection && !state.selection[i]) || colorAt(i) === color) return
  const { pixels } = state.currentStroke
  if (!pixels.has(i)) pixels.set(i, state.edits.get(i))
  state.edits.set(i, color)
}

// marks one pixel of the dot areas (0, 1 or 2, see state.ditherMask) as part of the current stroke
export function setDots(i: number, value: number) {
  if (state.ditherMask[i] === value) return
  const { dots } = state.currentStroke
  if (!dots.has(i)) dots.set(i, state.ditherMask[i])
  state.ditherMask[i] = value
}

// ends the current stroke, making it one undo step
export function commitStroke() {
  const step = state.currentStroke
  if (step && (step.pixels.size || step.dots.size)) {
    showStep(3)
    state.undoStack.push(step)
    if (state.undoStack.length > 100) state.undoStack.shift()
    state.redoStack = []
  }
  state.currentStroke = null
}

// takes back the current stroke without adding it to the history
export function cancelStroke() {
  const step = state.currentStroke
  if (!step) return
  state.currentStroke = null
  applyHistory([step], [])
}

// moves one step from the undo stack to the redo stack or back
export function applyHistory(from: Step[], to: Step[]) {
  const step = from.pop()
  if (!step) return
  const inverse: Step = { pixels: new Map(), dots: new Map() }
  for (const [i, value] of step.pixels) {
    inverse.pixels.set(i, state.edits.get(i))
    if (value === undefined) state.edits.delete(i)
    else state.edits.set(i, value)
  }
  for (const [i, value] of step.dots) {
    inverse.dots.set(i, state.ditherMask[i])
    state.ditherMask[i] = value
  }
  to.push(inverse)
  if (step.dots.size) redither()
  else paint()
}

export const inside = (x: number, y: number) =>
  x >= 0 && y >= 0 && x < state.artWidth && y < state.artHeight
