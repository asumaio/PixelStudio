/** Separation of the dark outline so it can be processed on its own. */

import { chroma, perceivedLightness, rgbToLab } from '../color/space'
import { lumaAt, neighbors4 } from '../grid'
import type { Pixels } from '../types'

// Dark strokes and thin lines: find them in the large image and keep them crisp at the final size.
// A "mask" is a byte array with 1 where there is a stroke.
// Lifts the dark stroke out and paints under it with the neighbouring colours (no halos).
// Returns the image without strokes and the stroke mask.
export function liftStrokes(
  data: Pixels,
  width: number,
  height: number,
  level: number,
  margin: number,
) {
  const count = width * height
  const mask = new Uint8Array(count)
  const darkLimit = perceivedLightness(0.16 + level * 0.045)
  for (let i = 0; i < count; i++) {
    const dark =
      data[i * 4 + 3] >= 128 &&
      rgbToLab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])[0] < darkLimit
    if (dark) mask[i] = 1
  }
  dropWideDarkAreas(mask, data, width, height, margin)

  // the hole to repaint: the stroke plus its anti-aliasing margin
  const hole = mask.slice()
  let front = []
  for (let i = 0; i < count; i++) if (mask[i]) front.push(i)
  for (let step = 0; step < margin; step++) {
    const next = []
    for (const i of front) {
      for (const j of neighbors4(i, width, count)) {
        if (j < 0 || hole[j]) continue
        const lab = rgbToLab(data[j * 4], data[j * 4 + 1], data[j * 4 + 2])
        if (lab[0] > 0.55 && chroma(lab) > 0.095) continue // vivid colours (a golden thread) stay
        hole[j] = 1
        next.push(j)
      }
    }
    front = next
  }

  // fill the hole from its rim inwards
  const result = data.slice()
  const filled = new Uint8Array(count)
  let rim = []
  for (let i = 0; i < count; i++) {
    if (hole[i] && neighbors4(i, width, count).some((j) => j >= 0 && !hole[j])) rim.push(i)
  }
  while (rim.length) {
    for (const i of rim) {
      if (!hole[i]) continue
      const source = neighbors4(i, width, count).find((j) => j >= 0 && !hole[j])
      if (source === undefined) continue
      for (let c = 0; c < 4; c++) result[i * 4 + c] = result[source * 4 + c]
      filled[i] = 1
    }
    for (const i of rim) if (filled[i]) hole[i] = 0
    const next = []
    for (const i of rim) {
      for (const j of neighbors4(i, width, count)) {
        if (j >= 0 && hole[j] && !filled[j]) next.push(j)
      }
    }
    rim = [...new Set(next)]
  }
  return { pixels: result, mask }
}

// A wide dark area is not a stroke: counts darkness and light around each pixel
// with summed-area tables and removes those areas from the mask.
function dropWideDarkAreas(
  mask: Uint8Array,
  data: Pixels,
  width: number,
  height: number,
  margin: number,
) {
  const stride = width + 1
  const darkSum = new Float64Array(stride * (height + 1))
  const lightSum = new Float64Array(stride * (height + 1))
  const radius = Math.round(margin * 1.75)
  for (let y = 0; y < height; y++) {
    let dark = 0
    let light = 0
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      dark += mask[i]
      if (!mask[i]) light += lumaAt(data, i * 4)
      darkSum[(y + 1) * stride + x + 1] = darkSum[y * stride + x + 1] + dark
      lightSum[(y + 1) * stride + x + 1] = lightSum[y * stride + x + 1] + light
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      if (!mask[i]) continue
      const x0 = Math.max(0, x - radius)
      const y0 = Math.max(0, y - radius)
      const x1 = Math.min(width, x + radius + 1)
      const y1 = Math.min(height, y + radius + 1)
      const box = (table) =>
        table[y1 * stride + x1] -
        table[y0 * stride + x1] -
        table[y1 * stride + x0] +
        table[y0 * stride + x0]
      const area = (x1 - x0) * (y1 - y0)
      const dark = box(darkSum)
      if (dark > area * 0.62 || box(lightSum) / Math.max(1, area - dark) < 95) mask[i] = 0
    }
  }
}
