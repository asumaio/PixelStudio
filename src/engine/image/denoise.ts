/** Noise removal that keeps edges. */

import type { Pixels } from '../types'
import { withKernels } from '../wasm/kernels'

// 3x3 median filter: removes noise without blurring edges.
export function medianFilter(data: Pixels, width: number, height: number) {
  const result = data.slice()
  return withKernels(({ kernels, put, get }) => {
    const to = put(result)
    kernels.median(put(data), to, width, height)
    return get(to, result)
  })
}

// Kuwahara filter: each pixel takes the average of its calmest quadrant, a "painted" look.
export function kuwaharaFilter(data: Pixels, width: number, height: number, radius: number) {
  const result = data.slice()
  return withKernels(({ kernels, put, get }) => {
    const to = put(result)
    kernels.kuwahara(put(data), to, width, height, radius)
    return get(to, result)
  })
}
