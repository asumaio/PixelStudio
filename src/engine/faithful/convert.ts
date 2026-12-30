/**
 * The image as it is: matched to the palette with nothing cleaned or simplified. It arrives already
 * at the final size, because the engine's own downscaling keeps dominant colours and drops detail.
 */

import { redmeanDistance } from '../color/redmean'
import type { ConvertResult, Pixels, Rgb } from '../types'

// The same distance as dithering uses, so that error diffusion continues from these colours.
export function convertFaithful(
  source: Pixels,
  width: number,
  height: number,
  palette: Rgb[],
): ConvertResult {
  const indices = new Int16Array(width * height).fill(-1)
  const known = new Map<number, number>() // RGB -> palette index
  for (let i = 0; i < indices.length; i++) {
    const p = i * 4
    if (source[p + 3] < 128) continue
    const rgb = [source[p], source[p + 1], source[p + 2]]
    const key = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
    let best = known.get(key)
    if (best === undefined) {
      best = 0
      for (let k = 1; k < palette.length; k++) {
        if (redmeanDistance(rgb, palette[k]) < redmeanDistance(rgb, palette[best])) best = k
      }
      known.set(key, best)
    }
    indices[i] = best
  }
  return { indices, source, width, height, shading: null }
}
