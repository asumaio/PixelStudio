/** Downscaling that keeps the dominant colour of each block. */

import type { Pixels } from '../types'

// Downscales by an integer factor, keeping the dominant colour of each block instead of the average.
export function downscaleByBlocks(data: Pixels, width: number, height: number, scale: number) {
  const result = new Uint8ClampedArray(width * height * 4)
  const sourceWidth = width * scale
  const block = new Uint8Array(scale * scale * 3) // the opaque colours of one block, reused
  const luma = (p: number) => 0.3 * block[p] + 0.59 * block[p + 1] + 0.11 * block[p + 2]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let length = 0
      for (let j = 0; j < scale; j++) {
        for (let i = 0; i < scale; i++) {
          const p = ((y * scale + j) * sourceWidth + x * scale + i) * 4
          if (data[p + 3] < 128) continue
          block[length] = data[p]
          block[length + 1] = data[p + 1]
          block[length + 2] = data[p + 2]
          length += 3
        }
      }
      if (length / 3 < (scale * scale) / 2) continue

      // split the block into two colour clusters, starting from the darkest and lightest pixel
      let darkest = 0
      let lightest = 0
      for (let p = 0; p < length; p += 3) {
        if (luma(p) < luma(darkest)) darkest = p
        if (luma(p) > luma(lightest)) lightest = p
      }
      let aR = block[darkest]
      let aG = block[darkest + 1]
      let aB = block[darkest + 2]
      let bR = block[lightest]
      let bG = block[lightest + 1]
      let bB = block[lightest + 2]
      let countA = 0
      let countB = 0
      for (let pass = 0; pass < 3; pass++) {
        let sumAR = 0
        let sumAG = 0
        let sumAB = 0
        let sumBR = 0
        let sumBG = 0
        let sumBB = 0
        countA = countB = 0
        for (let p = 0; p < length; p += 3) {
          const r = block[p]
          const g = block[p + 1]
          const b = block[p + 2]
          const toA = (r - aR) ** 2 + (g - aG) ** 2 + (b - aB) ** 2
          const toB = (r - bR) ** 2 + (g - bG) ** 2 + (b - bB) ** 2
          if (toA <= toB) {
            countA++
            sumAR += r
            sumAG += g
            sumAB += b
          } else {
            countB++
            sumBR += r
            sumBG += g
            sumBB += b
          }
        }
        if (countA) {
          aR = sumAR / countA
          aG = sumAG / countA
          aB = sumAB / countA
        }
        if (countB) {
          bR = sumBR / countB
          bG = sumBG / countB
          bB = sumBB / countB
        }
      }
      const o = (y * width + x) * 4
      const useA = countA >= countB
      result[o] = useA ? aR : bR
      result[o + 1] = useA ? aG : bG
      result[o + 2] = useA ? aB : bB
      result[o + 3] = 255
    }
  }
  return result
}
