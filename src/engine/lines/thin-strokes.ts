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
  found -= dropShapeTips(mask, luma, width, height, Math.max(2, scale))
  return found > Math.max(20, Math.sqrt(count) * 0.2) ? mask : null
}

// A short bit of "line" next to a solid area of its own darkness is the tip or corner of that shape
// (a letter end, the overshoot of upscaling), and drawing it would invent a dark dot. Short marks
// on their own stay. `unit` is one pixel of the result. Returns how many pixels were removed.
function dropShapeTips(
  mask: Uint8Array,
  luma: Float32Array,
  width: number,
  height: number,
  unit: number,
) {
  const visited = new Uint8Array(mask.length)
  let removed = 0
  const directions = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy]))
  // is there a solid area no lighter than `limit` two units away from pixel i?
  const nextToShape = (i: number, limit: number) => {
    const x = i % width
    const y = (i / width) | 0
    return directions.some(([dx, dy]) => {
      const cx = x + 2 * unit * dx
      const cy = y + 2 * unit * dy
      return directions.every(([sx, sy]) => {
        const qx = cx + unit * sx
        const qy = cy + unit * sy
        if (qx < 0 || qy < 0 || qx >= width || qy >= height) return false
        const v = luma[qy * width + qx]
        return v >= 0 && v <= limit
      })
    })
  }
  for (let seed = 0; seed < mask.length; seed++) {
    if (!mask[seed] || visited[seed]) continue
    const piece = [seed]
    visited[seed] = 1
    let left = width
    let right = 0
    let top = height
    let bottom = 0
    let total = 0
    for (let next = 0; next < piece.length; next++) {
      const x = piece[next] % width
      const y = (piece[next] / width) | 0
      total += luma[piece[next]]
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
      for (const [dx, dy] of directions) {
        const j = piece[next] + dy * width + dx
        if (x + dx >= 0 && x + dx < width && mask[j] && !visited[j]) {
          visited[j] = 1
          piece.push(j)
        }
      }
    }
    if (Math.max(right - left, bottom - top) + 1 >= 4 * unit) continue
    const limit = total / piece.length + 20
    if (!piece.some((i) => nextToShape(i, limit))) continue
    for (const i of piece) mask[i] = 0
    removed += piece.length
  }
  return removed
}
