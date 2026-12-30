/** Outlines, strokes and fine lines drawn over the chosen colours. */

import { chroma, labDistance, rgbToLab } from '../color/space'
import { nearestPaint } from '../flat/sample'
import { neighbors4 } from '../grid'
import type { ColorMatch, Indices, Lab, Pixels } from '../types'

// average colour of each stroke pixel, smoothed along the line
export function averageStrokeColors(
  data: Pixels,
  largeMask,
  mask: Uint8Array,
  width: number,
  height: number,
  scale: number,
) {
  const sums = new Float64Array(width * height * 4) // [count, r, g, b]
  for (let y = 0; y < height * scale; y++) {
    for (let x = 0; x < width * scale; x++) {
      const i = y * width * scale + x
      if (!largeMask[i]) continue
      const q = (((y / scale) | 0) * width + ((x / scale) | 0)) * 4
      sums[q]++
      for (let c = 0; c < 3; c++) sums[q + 1 + c] += data[i * 4 + c]
    }
  }
  const colors = new Float32Array(width * height * 3)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      if (!mask[i]) continue
      let n = 0
      let r = 0
      let g = 0
      let b = 0
      for (let j = Math.max(0, y - 3); j <= Math.min(height - 1, y + 3); j++) {
        for (let q = Math.max(0, x - 3); q <= Math.min(width - 1, x + 3); q++) {
          const p = (j * width + q) * 4
          n += sums[p]
          r += sums[p + 1]
          g += sums[p + 2]
          b += sums[p + 3]
        }
      }
      if (n) {
        colors[i * 3] = r / n
        colors[i * 3 + 1] = g / n
        colors[i * 3 + 2] = b / n
      }
    }
  }
  return colors
}

// darkens the darker side of strong edges
export function enhanceOutlines(
  indices: Indices,
  protect: Uint8Array,
  chosen: number[],
  lab: Lab[],
  width: number,
  strength: number,
) {
  const count = indices.length
  const contrastLimit = 0.45 - strength * 0.07
  const result = indices.slice()
  const candidates = chosen.concat(lab.map((_, k: number) => k))
  // the darker version of each colour
  const shadeOf = lab.map((color) => {
    const wanted = [color[0] * 0.45, color[1], color[2]]
    return candidates.reduce(
      (best, k: number) =>
        lab[k][0] < color[0] - 0.12 && labDistance(lab[k], wanted) < labDistance(lab[best], wanted)
          ? k
          : best,
      0,
    )
  })
  for (let p = 0; p < count; p++) {
    const own = indices[p]
    if (own < 0) continue
    const edge = neighbors4(p, width, count).some(
      (q) => q >= 0 && indices[q] >= 0 && lab[indices[q]][0] - lab[own][0] > contrastLimit,
    )
    if (edge) {
      result[p] = shadeOf[own]
      protect[p] = 1
    }
  }
  return result
}

// stroke pixels get the palette colour closest to a slightly darker version of what was there
export function paintStroke(indices: Indices, stroke, lab: Lab[], match: ColorMatch) {
  const cache = new Map()
  for (let i = 0; i < indices.length; i++) {
    if (!stroke.mask[i] || indices[i] < 0) continue
    const r = stroke.colors[i * 3]
    const g = stroke.colors[i * 3 + 1]
    const b = stroke.colors[i * 3 + 2]
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
    let paint = cache.get(key)
    if (paint === undefined) {
      const wanted = rgbToLab(r, g, b)
      wanted[0] *= 0.8
      paint = nearestPaint(wanted, lab, match)
      cache.set(key, paint)
    }
    indices[i] = paint
  }
}

// draws the fine lines of the original, one colour per line
export function drawFineLines(
  indices: Indices,
  lines,
  protect: Uint8Array,
  chosen: number[],
  lab: Lab[],
  match: ColorMatch,
  width: number,
  height: number,
) {
  const count = width * height
  const result = indices.slice()
  const isLine = new Uint8Array(count)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      if (!lines.mask[i] || indices[i] < 0 || protect[i]) continue
      const wanted = [
        lines.lab[i * 3] - lines.depth[i] * 0.7,
        lines.lab[i * 3 + 1],
        lines.lab[i * 3 + 2],
      ]
      const surroundings = lines.lab[i * 3] + lines.depth[i]
      let best = -1
      let bestScore = 9
      for (const k of chosen) {
        if (lab[k][0] > surroundings - 0.035 || chroma(lab[k]) > chroma(wanted) + 0.05) continue
        const score = match(wanted, lab[k])
        if (score < bestScore) {
          bestScore = score
          best = k
        }
      }
      if (best < 0 || bestScore > 0.03) continue
      result[i] = lab[indices[i]][0] < lab[best][0] ? indices[i] : best
      isLine[i] = 1
    }
  }

  // each pixel follows the majority of the line around it
  for (let pass = 0; pass < 3; pass++) {
    const before = result.slice()
    for (let y = 2; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) {
        const i = y * width + x
        if (!isLine[i]) continue
        const votes = new Map([[before[i], 1]])
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const k = i + dy * width + dx
            if (isLine[k]) votes.set(before[k], (votes.get(before[k]) || 0) + 1)
          }
        }
        let winner = before[i]
        for (const [color, n] of votes) if (n > votes.get(winner)) winner = color
        if (labDistance(lab[winner], lab[before[i]]) < 0.05) result[i] = winner
      }
    }
  }

  // lone leftovers are dropped
  const around = [1, -1, width, -width, width + 1, width - 1, 1 - width, -width - 1]
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      if (!isLine[i]) continue
      if (around.some((offset) => result[i + offset] === result[i])) protect[i] = 1
      else result[i] = indices[i]
    }
  }
  return result
}
