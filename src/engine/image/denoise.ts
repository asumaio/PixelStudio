/** Noise removal that keeps edges. */

import { lumaAt } from '../grid'
import type { Pixels } from '../types'

// 3x3 median filter: removes noise without blurring edges.
export function medianFilter(data: Pixels, width: number, height: number) {
  const result = data.slice()
  const sorted = new Uint8Array(9)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      for (let c = 0; c < 3; c++) {
        let n = 0
        for (let j = -1; j <= 1; j++) {
          for (let i = -1; i <= 1; i++) {
            const value = data[((y + j) * width + x + i) * 4 + c]
            let slot = n++
            while (slot && sorted[slot - 1] > value) {
              sorted[slot] = sorted[slot - 1]
              slot--
            }
            sorted[slot] = value
          }
        }
        result[(y * width + x) * 4 + c] = sorted[4]
      }
    }
  }
  return result
}

// Kuwahara filter: each pixel takes the average of its calmest quadrant, a "painted" look.
export function kuwaharaFilter(data: Pixels, width: number, height: number, radius: number) {
  const result = data.slice()
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let lowestVariance = 1e18
      let red: number
      let green: number
      let blue: number
      for (let quadrant = 0; quadrant < 4; quadrant++) {
        const dx = quadrant & 1 ? 0 : -radius
        const dy = quadrant & 2 ? 0 : -radius
        let r = 0
        let g = 0
        let b = 0
        let lumaSum = 0
        let lumaSquares = 0
        let n = 0
        const yEnd = Math.min(height - 1, y + dy + radius)
        const xEnd = Math.min(width - 1, x + dx + radius)
        for (let j = Math.max(0, y + dy); j <= yEnd; j++) {
          for (let i = Math.max(0, x + dx); i <= xEnd; i++) {
            const p = (j * width + i) * 4
            const l = lumaAt(data, p)
            r += data[p]
            g += data[p + 1]
            b += data[p + 2]
            lumaSum += l
            lumaSquares += l * l
            n++
          }
        }
        const variance = lumaSquares / n - (lumaSum / n) ** 2
        if (n && variance < lowestVariance) {
          lowestVariance = variance
          red = r / n
          green = g / n
          blue = b / n
        }
      }
      const p = (y * width + x) * 4
      result[p] = red
      result[p + 1] = green
      result[p + 2] = blue
    }
  }
  return result
}
