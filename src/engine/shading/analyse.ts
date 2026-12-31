/** Finding where dots may and may not go. */

import { rgbToLab } from '../color/space'
import { TUNING } from '../tuning'
import type { Indices } from '../types'
import { withKernels } from '../wasm/kernels'

// lab colour of every pixel, with gradients smoothed without crossing edges
export function smoothGradients(
  source: any,
  {
    width,
    height,
    count,
    indices,
  }: { width: number; height: number; count: number; indices: Indices },
) {
  const pixels = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    if (source[i * 4 + 3] >= 128) {
      pixels.set(rgbToLab(source[i * 4], source[i * 4 + 1], source[i * 4 + 2]), i * 3)
    }
  }
  return withKernels(({ kernels, put, get }) => {
    const out = kernels.smooth_gradients(put(pixels), put(indices), width, height)
    return get(out, pixels)
  })
}

// outlines and details never get dots
export function findHardPixels(
  pixels: Float32Array,
  {
    width,
    count,
    indices,
    protect,
  }: { width: number; count: number; indices: Indices; protect: Uint8Array },
) {
  const hard = new Uint8Array(count)
  return withKernels(({ kernels, put, get }) => {
    const marked = put(hard)
    const kept = protect ? put(protect) : 0
    kernels.hard_pixels(put(pixels), put(indices), kept, marked, width, count)
    return get(marked, hard)
  })
}

// Pixels where the image has volume (a real gradient with no edges inside):
// dots are cheap there, while on flat areas the solid colour wins.
export function findGradientPixels(
  pixels: Float32Array,
  hard: Uint8Array,
  { width, height, count }: { width: number; height: number; count: number },
) {
  const inGradient = new Uint8Array(count)
  const reach = Math.max(5, Math.round(Math.min(width, height) * 0.03))
  return withKernels(({ kernels, put, get }) => {
    const marked = put(inGradient)
    kernels.gradient_pixels(
      put(pixels),
      put(hard),
      marked,
      width,
      height,
      reach,
      TUNING.shading.gradientThreshold,
    )
    return get(marked, inGradient)
  })
}
