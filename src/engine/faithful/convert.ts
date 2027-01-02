/**
 * The image as it is: matched to the palette, with at most its stray pixels cleaned. It arrives
 * already at the final size, because the engine's own downscaling keeps dominant colours and drops
 * detail.
 */

import { createPicker } from '../color/pick'
import type { ConvertResult, Pixels, Rgb } from '../types'
import { cleanStray } from './cleanup'

// Dithering uses the same measure, so that error diffusion continues from these colours.
export function convertFaithful(
  source: Pixels,
  width: number,
  height: number,
  palette: Rgb[],
  { matching, cleanup = 0 }: { matching?: string; cleanup?: number } = {},
): ConvertResult {
  const indices = new Int16Array(width * height).fill(-1)
  const pick = createPicker(palette, matching)
  const rgb = [0, 0, 0]
  for (let i = 0; i < indices.length; i++) {
    const p = i * 4
    if (source[p + 3] < 128) continue
    rgb[0] = source[p]
    rgb[1] = source[p + 1]
    rgb[2] = source[p + 2]
    indices[i] = pick(rgb)
  }
  return {
    indices: cleanStray(indices, source, width, height, palette, cleanup),
    source,
    width,
    height,
    shading: null,
  }
}
