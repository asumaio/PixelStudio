/** Crop and the history of crops. */

import { applyDithering } from '../dither/apply'
import { setImage } from '../io/open'
import { markStyle } from '../settings/style-cards'
import { state } from '../state'
import type { Cell, SourceImage } from '../types'
import { $ } from '../ui/dom'
import { imageSettings } from './area'
import { applyHistory } from './history'
import { paint } from './view'

const snapshot = () => ({
  image: state.sourceImage,
  width: state.artWidth,
  edits: new Map(state.edits),
  ditherMask: state.ditherMask?.slice(),
  undoStack: [...state.undoStack],
  redoStack: [...state.redoStack],
  settings: { ...imageSettings() },
  styleId: state.imageKept?.styleId ?? state.styleId,
})

function restoreSnapshot(saved) {
  state.onConverted = () => {
    state.edits = saved.edits
    state.undoStack = saved.undoStack
    state.redoStack = saved.redoStack
    if (saved.ditherMask && saved.ditherMask.length === state.artWidth * state.artHeight) {
      state.ditherMask = saved.ditherMask
    }
    state.rendered = applyDithering(
      state.converted,
      state.conversion,
      state.artWidth,
      state.settings,
      state.ditherMask,
    )
    paint()
  }
  $('w').value = saved.width
  state.styleId = saved.styleId
  setImage(saved.image, false, saved.settings)
  markStyle()
}

// undo or redo: first the strokes, then the crops
export function history(back) {
  const [from, to] = back ? [state.undoStack, state.redoStack] : [state.redoStack, state.undoStack]
  if (from.length) return applyHistory(from, to)
  const [past, next] = back ? [state.cropPast, state.cropNext] : [state.cropNext, state.cropPast]
  if (past.length) {
    next.push(snapshot())
    restoreSnapshot(past.pop())
  }
}

export function uncrop() {
  if (state.sourceImage !== state.originalImage && state.cropPast.length) {
    const first = state.cropPast[0]
    state.cropPast = []
    state.cropNext = []
    restoreSnapshot(first)
  }
}

// crop the source image to the rectangle from a to b (in artwork pixels)
export function crop(a: Cell, b: Cell) {
  const factor = state.sourceImage.width / state.artWidth
  const x = Math.min(a[0], b[0]) * factor
  const y = (Math.min(a[1], b[1]) * state.sourceImage.height) / state.artHeight
  const width = Math.abs(b[0] - a[0]) * factor
  const height = (Math.abs(b[1] - a[1]) * state.sourceImage.height) / state.artHeight
  if (width < 8 || height < 8) return
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  canvas
    .getContext('2d')
    .drawImage(state.sourceImage, x, y, width, height, 0, 0, canvas.width, canvas.height)
  const cropped: SourceImage = new Image()
  const { referenceWidth } = state.sourceImage
  if (referenceWidth) cropped.referenceWidth = (referenceWidth * width) / state.sourceImage.width
  cropped.onload = () => {
    state.cropPast.push(snapshot())
    state.cropNext = []
    setImage(cropped, true)
  }
  cropped.src = canvas.toDataURL()
}
