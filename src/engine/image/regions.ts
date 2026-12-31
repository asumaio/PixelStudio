/** Merging of similar neighbouring pixels. */
import type { Pixels } from '../types'
import { withKernels } from '../wasm/kernels'

// Merges similar neighbouring pixels into single-colour areas (lines with contrast survive).
export function mergeSimilarRegions(data: Pixels, width: number, height: number, level: number) {
  const result = data.slice()
  return withKernels(({ kernels, put, get }) => {
    const to = put(result)
    kernels.merge_regions(put(data), to, width, height, level)
    return get(to, result)
  })
}
