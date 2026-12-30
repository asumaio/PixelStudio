/** Second colour that dithering may mix into each pixel. */

import { labDistance, rgbToLab } from '../color/space'
import type { Indices, Lab, Pixels } from '../types'

// for each pixel: the second colour that, mixed in, gets closest to the original
export function findBlendColors(
  indices: Indices,
  stroke,
  source: Pixels,
  lab: Lab[],
  chosen: number[],
) {
  const count = indices.length
  const blendColor = new Int16Array(count).fill(-1)
  const blendAmount = new Uint8Array(count)
  const cache = new Map()

  const bestBlend = (wanted: Lab, a: any) => {
    const from = lab[a]
    let best = [-1, 0]
    let bestError = 1e9
    for (const k of chosen) {
      if (k === a) continue
      const to = lab[k]
      const step = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
      const length = step[0] * step[0] + step[1] * step[1] + step[2] * step[2]
      const along =
        ((wanted[0] - from[0]) * step[0] +
          (wanted[1] - from[1]) * step[1] +
          (wanted[2] - from[2]) * step[2]) /
        length
      const t = Math.max(0, Math.min(0.5, along))
      const mix = [from[0] + t * step[0], from[1] + t * step[1], from[2] + t * step[2]]
      // mixing two very different colours looks noisy, so that costs extra
      const error = labDistance(wanted, mix) + 0.06 * length * t * (1 - t)
      if (t > 0.04 && error < bestError) {
        bestError = error
        best = [k, Math.round(t * 255)]
      }
    }
    return best
  }

  for (let i = 0; i < count; i++) {
    const a = indices[i]
    if (stroke?.mask[i]) {
      blendColor[i] = -2
      continue
    }
    if (a < 0 || source[i * 4 + 3] < 128) continue
    const r = source[i * 4]
    const g = source[i * 4 + 1]
    const b = source[i * 4 + 2]
    const key = (((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2)) * 256 + a
    let blend = cache.get(key)
    if (!blend) {
      blend = bestBlend(rgbToLab(r, g, b), a)
      cache.set(key, blend)
    }
    ;[blendColor[i], blendAmount[i]] = blend
  }
  return { blendColor, blendAmount }
}
