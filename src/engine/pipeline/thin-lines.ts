/** Thin light or dark lines (whiskers, threads, cables) that smoothing and cleanup would break. */

import { labDistance, rgbToLab } from '../color/space'
import { lumaAt } from '../grid'
import { TUNING } from '../tuning'
import type { ColorMatch, Indices, Lab, Pixels } from '../types'

// steps across a line, one for each of four orientations
const ACROSS = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
]

// Marks 1-2 pixel wide ridges of lightness that run for a while: +1 lighter than both sides, -1 darker.
export function findThinLines(data: Pixels, width: number, height: number) {
  const { contrast, minPixels, minLength } = TUNING.thinLines
  const count = width * height
  const luma = new Float32Array(count)
  for (let i = 0; i < count; i++) luma[i] = lumaAt(data, i * 4)

  const ridge = new Int8Array(count)
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const i = y * width + x
      if (data[i * 4 + 3] < 128) continue
      const own = luma[i]
      for (const [dx, dy] of ACROSS) {
        const step = dy * width + dx
        const before = luma[i - 2 * step]
        const after = luma[i + 2 * step]
        // the centre of the line only, so that it stays thin
        if (
          own - Math.max(before, after) > contrast &&
          own >= luma[i - step] &&
          own > luma[i + step]
        ) {
          ridge[i] = 1
        } else if (
          Math.min(before, after) - own > contrast &&
          own <= luma[i - step] &&
          own < luma[i + step]
        ) {
          ridge[i] = -1
        }
      }
    }
  }

  // grain also has ridges, but short ones
  const lines = new Int8Array(count)
  const visited = new Uint8Array(count)
  for (let seed = 0; seed < count; seed++) {
    if (!ridge[seed] || visited[seed]) continue
    const sign = ridge[seed]
    const line = [seed]
    visited[seed] = 1
    let left = width
    let right = 0
    let top = height
    let bottom = 0
    for (let next = 0; next < line.length; next++) {
      const i = line[next]
      const x = i % width
      const y = (i / width) | 0
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const j = i + dy * width + dx
          if (ridge[j] === sign && !visited[j]) {
            visited[j] = 1
            line.push(j)
          }
        }
      }
    }
    const length = Math.max(right - left, bottom - top) + 1
    // long and narrow: a blob of grain fills much of its box
    if (
      line.length >= minPixels &&
      length >= minLength &&
      line.length < (right - left + 1) * (bottom - top + 1) * 0.6 + length
    ) {
      for (const i of line) lines[i] = sign
    }
  }
  return lines
}

// Paints the lines again from the unsmoothed image, keeping them apart from what surrounds them.
export function drawThinLines(
  indices: Indices,
  lines: Int8Array,
  original: Pixels,
  protect: Uint8Array,
  chosen: number[],
  lab: Lab[],
  match: ColorMatch,
  width: number,
) {
  const result = indices.slice()
  const drawn = new Uint8Array(indices.length)
  for (let i = 0; i < indices.length; i++) {
    const sign = lines[i]
    if (!sign || indices[i] < 0 || protect[i]) continue
    // the usual paint next to the line
    const around = new Map<number, number>()
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const j = i + dy * width + dx
        if (!lines[j] && indices[j] >= 0) around.set(indices[j], (around.get(indices[j]) || 0) + 1)
      }
    }
    let ground = -1
    for (const [color, n] of around) if (ground < 0 || n > around.get(ground)) ground = color
    if (ground < 0) continue

    const p = i * 4
    const wanted = rgbToLab(original[p], original[p + 1], original[p + 2])
    let best = -1
    let bestScore = 9
    for (const k of chosen) {
      // lighter lines get a lighter paint than their ground, darker lines a darker one
      if ((lab[k][0] - lab[ground][0]) * sign < TUNING.thinLines.step) continue
      // no new hues: a stray burgundy or orange pixel reads as noise, not as a line
      if (Math.hypot(lab[k][1] - wanted[1], lab[k][2] - wanted[2]) > TUNING.thinLines.hueGap)
        continue
      const score = match(wanted, lab[k])
      if (score < bestScore) {
        bestScore = score
        best = k
      }
    }
    // no paint close to the line: leave it, rather than draw a glaring one
    if (best < 0 || labDistance(wanted, lab[best]) > TUNING.thinLines.tolerance) continue
    result[i] = best
    drawn[i] = 1
  }

  // a repainted pixel that does not join up with the same paint is a speck, not a line
  const eight = [1, -1, width, -width, width + 1, width - 1, 1 - width, -width - 1]
  for (let i = 0; i < indices.length; i++) {
    if (!drawn[i]) continue
    if (eight.some((offset) => result[i + offset] === result[i])) protect[i] = 1
    else result[i] = indices[i]
  }
  return result
}
