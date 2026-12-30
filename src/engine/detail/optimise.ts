/** Per-pixel optimisation of the free pixels. */

import { chroma } from '../color/space'
import { TUNING } from '../tuning'
import type { Lab } from '../types'

// Moves one pixel at a time to the colour with the lowest total cost:
// own colour match + error of the local average + disagreement with similar neighbours.
export function optimise(
  current,
  free,
  candidates: any,
  wanted: Float32Array,
  active,
  chromaCap: Float32Array,
  lab: Lab[],
  image,
) {
  const t = TUNING.detail
  const { width, height, count } = image
  const lightScale = Math.sqrt(t.lightnessWeight)
  const colorScale = Math.sqrt(t.chromaWeight)
  const scaled = lab.map((l) => [l[0] * lightScale, l[1] * colorScale, l[2] * colorScale])
  const paintChroma = lab.map((color) => chroma(color))

  // what a neighbour of another colour costs, worked out once for every pair of palette colours
  const size = lab.length
  const lightStep = new Float64Array(size * size)
  const hueStep = new Float64Array(size * size)
  for (let k = 0; k < size; k++) {
    for (let other = 0; other < size; other++) {
      lightStep[k * size + other] = 0.6 + 2 * Math.min(0.4, Math.abs(lab[k][0] - lab[other][0]))
      hueStep[k * size + other] = Math.hypot(lab[k][1] - lab[other][1], lab[k][2] - lab[other][2])
    }
  }

  // 5x5 bell window used to average what the eye sees
  const bell = [1, 4, 6, 4, 1].map((v) => v / 16)
  const window = []
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) window.push([dx, dy, bell[dx + 2] * bell[dy + 2]])
  }
  // `blurred` holds the local average error (art minus original) around every pixel
  const blurred = new Float32Array(count * 3)
  const spreadError = (i: number, a: number, b: number, c: number) => {
    const x = i % width
    const y = (i / width) | 0
    for (const [dx, dy, weight] of window) {
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
      const p = (ny * width + nx) * 3
      blurred[p] += weight * a
      blurred[p + 1] += weight * b
      blurred[p + 2] += weight * c
    }
  }
  const error = new Float32Array(3)
  for (let i = 0; i < count; i++) {
    if (!active[i]) continue
    const paint = scaled[current[i]]
    error[0] = paint[0] - wanted[i * 3] * lightScale
    error[1] = paint[1] - wanted[i * 3 + 1] * colorScale
    error[2] = paint[2] - wanted[i * 3 + 2] * colorScale
    spreadError(i, error[0], error[1], error[2])
  }

  const centerWeight = 36 / 256
  const neighbors = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 0.5],
    [-1, 1, 0.5],
    [1, -1, 0.5],
    [-1, -1, 0.5],
  ]
  for (let pass = 0; pass < t.iterations; pass++) {
    let moved = 0
    for (let i = 0; i < count; i++) {
      if (!free[i]) continue
      const x = i % width
      const y = (i / width) | 0
      const own = current[i]
      const candidate = candidates[i]
      const now = scaled[own]
      const e0 = blurred[i * 3]
      const e1 = blurred[i * 3 + 1]
      const e2 = blurred[i * 3 + 2]
      const colors = []
      const weights = []
      for (const [dx, dy, closeness] of neighbors) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
        const p = ny * width + nx
        if (!active[p]) continue
        // neighbours that look alike in the original want the same colour; across an edge each side is free
        const difference =
          (wanted[i * 3] - wanted[p * 3]) ** 2 +
          3 *
            ((wanted[i * 3 + 1] - wanted[p * 3 + 1]) ** 2 +
              (wanted[i * 3 + 2] - wanted[p * 3 + 2]) ** 2)
        colors.push(current[p])
        weights.push((closeness * t.neighborWeight) / (1 + difference * t.neighborSharpness))
      }
      const colorfulness = Math.hypot(wanted[i * 3 + 1], wanted[i * 3 + 2])
      // on greyish pixels, mixing hues among neighbours is especially ugly
      const huePenalty =
        t.greyNeighborPenalty *
        Math.max(0, Math.min(1, (t.greyNeighborChroma - colorfulness) / 0.01))

      const cost = (k: number) => {
        const a = scaled[k][0] - now[0]
        const b = scaled[k][1] - now[1]
        const c = scaled[k][2] - now[2]
        let total =
          candidate.scores[k] +
          (paintChroma[k] > chromaCap[i] ? t.haloLimit * (paintChroma[k] - chromaCap[i]) : 0) +
          t.averageErrorWeight *
            (2 * (a * e0 + b * e1 + c * e2) + (a * a + b * b + c * c) * centerWeight)
        for (let n = 0; n < colors.length; n++) {
          const other = colors[n]
          if (other !== k) {
            const pair = k * size + other
            total += weights[n] * (lightStep[pair] + huePenalty * hueStep[pair])
          }
        }
        return total
      }

      let best = own
      let bestCost = cost(own)
      const consider = (k: number) => {
        const value = cost(k)
        if (value < bestCost - 1e-7) {
          bestCost = value
          best = k
        }
      }
      for (const k of candidate.best) if (k !== own) consider(k)
      // also the colours of the four direct neighbours
      for (let n = 0; n < 4 && n < colors.length; n++) {
        if (colors[n] !== own && colors[n] !== best) consider(colors[n])
      }
      if (best === own) continue
      moved++
      current[i] = best
      spreadError(i, scaled[best][0] - now[0], scaled[best][1] - now[1], scaled[best][2] - now[2])
    }
    if (moved < count * 0.001) break
  }
}
