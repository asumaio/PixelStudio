/** Downscaling that keeps the dominant colour of each block. */

import { labDistance } from '../color/space'
import type { Pixels } from '../types'

// Downscales by an integer factor, keeping the dominant colour of each block instead of the average.
export function downscaleByBlocks(data: Pixels, width: number, height: number, scale: number) {
  const result = new Uint8ClampedArray(width * height * 4)
  const sourceWidth = width * scale
  const luma = (p: number) => 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const block = []
      for (let j = 0; j < scale; j++) {
        for (let i = 0; i < scale; i++) {
          const p = ((y * scale + j) * sourceWidth + x * scale + i) * 4
          if (data[p + 3] >= 128) block.push([data[p], data[p + 1], data[p + 2]])
        }
      }
      if (block.length < (scale * scale) / 2) continue

      // split the block into two colour clusters, starting from the darkest and lightest pixel
      let a = block[0]
      let b = block[0]
      for (const p of block) {
        if (luma(p) < luma(a)) a = p
        if (luma(p) > luma(b)) b = p
      }
      let countA = 0
      let countB = 0
      for (let pass = 0; pass < 3; pass++) {
        const sumA = [0, 0, 0]
        const sumB = [0, 0, 0]
        countA = countB = 0
        for (const p of block) {
          if (labDistance(p, a) <= labDistance(p, b)) {
            countA++
            for (let c = 0; c < 3; c++) sumA[c] += p[c]
          } else {
            countB++
            for (let c = 0; c < 3; c++) sumB[c] += p[c]
          }
        }
        if (countA) a = sumA.map((v) => v / countA)
        if (countB) b = sumB.map((v) => v / countB)
      }
      result.set([...(countA >= countB ? a : b), 255], (y * width + x) * 4)
    }
  }
  return result
}
