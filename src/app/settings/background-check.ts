/** Whether the image has a single-colour background that the engine could flatten. */
import { flattenBackground } from '../../engine/tone/background'
import { state } from '../state'

const found = new WeakMap<object, boolean>()

export function hasFlatBackground() {
  const source = state.sourceImage
  if (!source) return false
  let result = found.get(source)
  if (result === undefined) {
    // a small copy is enough to tell
    const canvas = document.createElement('canvas')
    canvas.width = Math.min(200, source.width)
    canvas.height = Math.max(1, Math.round((canvas.width * source.height) / source.width))
    const context = canvas.getContext('2d', { willReadFrequently: true })!
    context.drawImage(source, 0, 0, canvas.width, canvas.height)
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
    result = flattenBackground(data, canvas.width, canvas.height)
    found.set(source, result)
  }
  return result
}
