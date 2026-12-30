/** Edge and texture preparation before forming zones. */

import { TUNING } from '../tuning'
import { labAt, pixelGap } from './distance'

// Step 1: clean edges. In-between pixels join the closer side.
export function sharpenTransitions(
  pixels: Float32Array,
  { width, height, opaque }: { width: number; height: number; opaque: Uint8Array },
  passes: number,
) {
  for (let pass = 0; pass < passes; pass++) {
    const result = pixels.slice()
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x
        if (!opaque[i]) continue
        let low = 9
        let high = -9
        let darkest = i
        let lightest = i
        for (let j = Math.max(0, y - 1); j <= Math.min(height - 1, y + 1); j++) {
          for (let q = Math.max(0, x - 1); q <= Math.min(width - 1, x + 1); q++) {
            const p = j * width + q
            if (!opaque[p]) continue
            const l = pixels[p * 3]
            if (l < low) {
              low = l
              darkest = p
            }
            if (l > high) {
              high = l
              lightest = p
            }
          }
        }
        if (high - low < 0.09) continue
        const side = pixels[i * 3] - low < (high - pixels[i * 3]) * 1.15 ? darkest : lightest
        result.set(labAt(pixels, side), i * 3)
      }
    }
    pixels = result
  }
  return pixels
}

// Step 2: smooth fine texture without crossing edges.
export function smoothTexture(
  pixels: Float32Array,
  { width, height, opaque }: { width: number; height: number; opaque: Uint8Array },
  passes: number,
) {
  const threshold = TUNING.painter.textureThreshold ** 2
  const radius = 2
  for (let pass = 0; pass < passes; pass++) {
    const result = pixels.slice()
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x
        if (!opaque[i]) continue
        let total = 0
        let l = 0
        let a = 0
        let b = 0
        for (let j = Math.max(0, y - radius); j <= Math.min(height - 1, y + radius); j++) {
          for (let q = Math.max(0, x - radius); q <= Math.min(width - 1, x + radius); q++) {
            const p = j * width + q
            if (!opaque[p]) continue
            const weight = 1 / (1 + (pixelGap(pixels, i, p) / threshold) ** 2)
            total += weight
            l += weight * pixels[p * 3]
            a += weight * pixels[p * 3 + 1]
            b += weight * pixels[p * 3 + 2]
          }
        }
        result[i * 3] = l / total
        result[i * 3 + 1] = a / total
        result[i * 3 + 2] = b / total
      }
    }
    pixels = result
  }
  return pixels
}
