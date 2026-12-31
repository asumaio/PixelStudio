/** Saving a file from the browser. */

import { toImage } from '../convert/job'
import { currentPixels } from '../editor/view'
import { state } from '../state'
import { translate } from '../ui/language'

export function saveBlob(blob: Blob, name: string) {
  if (!blob) return alert(translate('Image too large for that scale.'))
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

// the artwork as a canvas, each pixel `scale` screen pixels wide
export function artCanvas(scale: number) {
  const small = document.createElement('canvas')
  small.width = state.artWidth
  small.height = state.artHeight
  small
    .getContext('2d')
    .putImageData(toImage(currentPixels(), state.artWidth, state.artHeight), 0, 0)
  const canvas = document.createElement('canvas')
  canvas.width = state.artWidth * scale
  canvas.height = state.artHeight * scale
  const context = canvas.getContext('2d')
  context.imageSmoothingEnabled = false
  context.drawImage(small, 0, 0, canvas.width, canvas.height)
  return canvas
}
