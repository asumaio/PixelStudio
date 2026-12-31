/** Downscaling that keeps the dominant colour of each block. */

import type { Pixels } from '../types'
import { withKernels } from '../wasm/kernels'

// Downscales by an integer factor, keeping the dominant colour of each block instead of the average.
export function downscaleByBlocks(data: Pixels, width: number, height: number, scale: number) {
  const result = new Uint8ClampedArray(width * height * 4)
  return withKernels(({ kernels, put, room, get }) => {
    const to = room(result)
    kernels.downscale(put(data), to, width, height, scale)
    return get(to, result)
  })
}
