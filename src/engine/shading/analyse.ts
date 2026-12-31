/** Finding where dots may and may not go. */

import { rgbToLab } from '../color/space'
import { neighbors4 } from '../grid'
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
  pixels: any,
  {
    width,
    count,
    indices,
    protect,
  }: { width: number; count: number; indices: Indices; protect: Uint8Array },
) {
  const hard = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    if (indices[i] < 0 || protect?.[i]) {
      hard[i] = 1
      continue
    }
    const p = i * 3
    const onEdge = neighbors4(i, width, count).some(
      (j) =>
        j >= 0 &&
        (indices[j] < 0 ||
          (pixels[j * 3] - pixels[p]) ** 2 +
            (pixels[j * 3 + 1] - pixels[p + 1]) ** 2 +
            (pixels[j * 3 + 2] - pixels[p + 2]) ** 2 >
            0.0045),
    )
    if (onEdge) hard[i] = 1
  }
  return hard
}

// Pixels where the image has volume (a real gradient with no edges inside):
// dots are cheap there, while on flat areas the solid colour wins.
export function findGradientPixels(
  pixels: any,
  hard,
  { width, height, count }: { width: number; height: number; count: number },
) {
  const inGradient = new Uint8Array(count)
  const reach = Math.max(5, Math.round(Math.min(width, height) * 0.03))

  // how much the colour changes through pixel i along one direction
  const slopeAlong = (i: number, step: number, position: number, end: number) => {
    // walk both ways until an edge
    let before = 0
    while (before < reach && before < position && !hard[i - (before + 1) * step]) before++
    let after = 0
    while (after < reach && position + after + 1 < end && !hard[i + (after + 1) * step]) after++
    const length = before + after
    if (length < reach) return 0
    const a = (i - before * step) * 3
    const b = (i + after * step) * 3
    const k = (2 * reach) / length
    return (
      ((pixels[a] - pixels[b]) ** 2 +
        2 * (pixels[a + 1] - pixels[b + 1]) ** 2 +
        2 * (pixels[a + 2] - pixels[b + 2]) ** 2) *
      k *
      k
    )
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      if (hard[i]) continue
      const slope = slopeAlong(i, 1, x, width) + slopeAlong(i, width, y, height)
      if (slope > TUNING.shading.gradientThreshold) inGradient[i] = 1
    }
  }
  return inGradient
}
