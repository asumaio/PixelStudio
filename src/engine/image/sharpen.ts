/** Halo-free sharpening. */

import { lumaAt } from '../grid'
import type { Pixels } from '../types'

// General image filters used before and after choosing colours.
// "data" arguments are RGBA byte arrays; "indices" hold one palette index per pixel (-1 = empty).
// Boosts small details (eyes, letters) before picking colours.
export function sharpen(data: Pixels, width: number, height: number, strength: number) {
  const count = width * height
  const luma = new Float32Array(count)
  const blurred = new Float32Array(count)
  const result = data.slice()
  const radius = 2
  for (let i = 0; i < count; i++) luma[i] = lumaAt(data, i * 4)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0
      let n = 0
      for (let j = Math.max(0, y - radius); j <= Math.min(height - 1, y + radius); j++) {
        for (let i = Math.max(0, x - radius); i <= Math.min(width - 1, x + radius); i++) {
          if (data[(j * width + i) * 4 + 3] >= 128) {
            sum += luma[j * width + i]
            n++
          }
        }
      }
      blurred[y * width + x] = n ? sum / n : 0
    }
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      let darkest = 255
      let lightest = 0
      for (let j = Math.max(0, y - 1); j <= Math.min(height - 1, y + 1); j++) {
        for (let q = Math.max(0, x - 1); q <= Math.min(width - 1, x + 1); q++) {
          const value = luma[j * width + q]
          if (data[(j * width + q) * 4 + 3] >= 128) {
            if (value < darkest) darkest = value
            if (value > lightest) lightest = value
          }
        }
      }
      // never much lighter than the neighbours: avoids white halos
      const boosted = luma[i] + (luma[i] - blurred[i]) * strength
      const change = Math.max(darkest - 18, Math.min(lightest + 4, boosted)) - luma[i]
      for (let c = 0; c < 3; c++) result[i * 4 + c] = data[i * 4 + c] + change
    }
  }
  return result
}
