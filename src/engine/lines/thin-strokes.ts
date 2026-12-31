/** Detection of thin dark strokes in flat art. */

import type { Pixels } from '../types'
import { withKernels } from '../wasm/kernels'

// Finds thin dark strokes in flat art: a dip in lightness between two lighter sides,
// made only of black blended with them. Returns null when there are too few to matter.
export function findThinStrokes(
  data: Pixels,
  width: number,
  height: number,
  scale: number,
  zoom: number,
  flatColors,
) {
  const count = width * height
  // distances at which the two sides of a stroke are looked for
  const reaches = Int32Array.from(
    new Set([
      Math.max(2, Math.round(2 * zoom)),
      Math.max(2, Math.round(3 * zoom)),
      Math.max(2, Math.round(scale * 1.2)),
    ]),
  )
  // a slightly darker flag colour is not a stroke
  const flat = Float64Array.from(flatColors.flat() as number[])
  const mask = new Uint8Array(count)
  const found = withKernels(({ kernels, put, room, get }) => {
    const marked = room(mask)
    const total = kernels.thin_strokes(
      put(data),
      marked,
      width,
      height,
      scale,
      put(reaches),
      reaches.length,
      put(flat),
      flatColors.length,
    )
    get(marked, mask)
    return total
  })
  return found > Math.max(20, Math.sqrt(count) * 0.2) ? mask : null
}
