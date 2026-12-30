/** Detection of thin dark strokes in flat art. */

import { lumaAt } from '../grid'
import type { Pixels } from '../types'

// Finds thin dark strokes in flat art: a dip in lightness between two lighter sides,
// made only of black blended with them. Returns null when there are too few to matter.
export function findThinStrokes(
  data: Pixels,
  width: number,
  height: number,
  scale: number,
  zoom: number,
  flatColors,
) {
  const count = width * height
  const luma = new Float32Array(count)
  const mask = new Uint8Array(count)
  let found = 0
  for (let i = 0; i < count; i++) {
    luma[i] = data[i * 4 + 3] < 128 ? -1 : lumaAt(data, i * 4)
  }
  // distances at which the two sides of a stroke are looked for
  const reaches = [
    ...new Set([
      Math.max(2, Math.round(2 * zoom)),
      Math.max(2, Math.round(3 * zoom)),
      Math.max(2, Math.round(scale * 1.2)),
    ]),
  ]

  // can black blended with the colours of pixels p and q explain pixel i?
  const isBlackBlend = (i: number, p: number, q: number) => {
    let lowest = 9
    let highest = 0
    for (let c = 0; c < 3; c++) {
      const value = data[i * 4 + c]
      const side1 = data[p * 4 + c]
      const side2 = data[q * 4 + c]
      if (value > Math.max(side1, side2) + 12) return false
      if (Math.min(side1, side2) > 60) {
        const ratio = value / ((side1 + side2) / 2)
        lowest = Math.min(lowest, ratio)
        highest = Math.max(highest, ratio)
      }
    }
    if (highest - lowest > 0.42 && lowest < 9) return false
    // if the two sides alone explain the colour, there is no black there
    for (let t = 0; t <= 1; t += 0.125) {
      let error = 0
      for (let c = 0; c < 3; c++) {
        const mix = data[p * 4 + c] * t + data[q * 4 + c] * (1 - t)
        error = Math.max(error, Math.abs(data[i * 4 + c] - mix))
      }
      if (error < 38) return false
    }
    // nor when it is just a slightly darker flag colour (upscaling overshoot does that)
    return !flatColors.some((color) => {
      const brightest = Math.max(...color)
      const ratio = Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) / brightest
      return (
        ratio > 0.66 &&
        ratio < 1.1 &&
        color.every((v: number, c: number) => Math.abs(data[i * 4 + c] - v * ratio) < 42)
      )
    })
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const value = luma[i]
      if (value < 0 || value > 170) continue
      search: for (const reach of reaches) {
        const diagonal = Math.ceil(reach * 0.75)
        for (const [dx, dy] of [
          [reach, 0],
          [0, reach],
          [diagonal, diagonal],
          [diagonal, -diagonal],
        ]) {
          if (x - dx < 0 || x + dx >= width || y - Math.abs(dy) < 0 || y + Math.abs(dy) >= height) {
            continue
          }
          const p = i + dy * width + dx
          const q = i - dy * width - dx
          const darkerSide = Math.min(luma[p], luma[q])
          if (darkerSide < 38 || value > darkerSide * 0.74) continue
          if (!isBlackBlend(i, p, q)) continue
          // without supersampling a pale stroke must be the darkest of its immediate neighbours
          const step = Math.sign(dy) * width + Math.sign(dx)
          const weak =
            scale === 1 &&
            value > darkerSide * 0.5 &&
            !(value <= luma[i + step] && value < luma[i - step])
          mask[i] = weak ? 0 : 1
          if (mask[i]) {
            found++
            break search
          }
        }
      }
    }
  }
  return found > Math.max(20, Math.sqrt(count) * 0.2) ? mask : null
}
