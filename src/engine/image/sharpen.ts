/** Halo-free sharpening. */

import type { Pixels } from '../types'
import { withKernels } from '../wasm/kernels'

// Boosts small details (eyes, letters) before picking colours.
// "data" is an RGBA byte array; the result never gets much lighter than the neighbours (no halos).
export function sharpen(data: Pixels, width: number, height: number, strength: number) {
  const result = data.slice()
  return withKernels(({ kernels, put, get }) => {
    const to = put(result)
    kernels.sharpen(put(data), to, width, height, strength)
    return get(to, result)
  })
}
