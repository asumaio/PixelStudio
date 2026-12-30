/** Removal of islands and anti-aliasing leftovers from an indexed image. */

import { labDistance } from '../color/space'
import { neighbors4 } from '../grid'
import type { Indices, Lab } from '../types'

// Merges small islands into the neighbouring colour, unless the contrast is high (eyes, highlights).
export function mergeSmallIslands(
  indices: Indices,
  lab: Lab[],
  width: number,
  height: number,
  level: number,
) {
  const count = width * height
  const visited = new Uint8Array(count)
  const scale = Math.max(1, count / 2e5)
  const maxSize = Math.round([0, 2, 5, 10, 18][level] * scale)
  const stack = []
  for (let seed = 0; seed < count; seed++) {
    if (visited[seed] || indices[seed] < 0) continue
    const own = indices[seed]
    const island = [] // stops growing once it is too big to matter
    const touching = new Map()
    visited[seed] = 1
    stack.push(seed)
    while (stack.length) {
      const i = stack.pop()
      if (island.length <= maxSize) island.push(i)
      for (const j of neighbors4(i, width, count)) {
        if (j < 0) continue
        if (indices[j] === own) {
          if (!visited[j]) {
            visited[j] = 1
            stack.push(j)
          }
        } else if (indices[j] >= 0 && island.length <= maxSize) {
          touching.set(indices[j], (touching.get(indices[j]) || 0) + 1)
        }
      }
    }
    if (island.length > maxSize || !touching.size) continue

    let best = -1
    let bestScore = -1
    for (const [color, contact] of touching) {
      const score = contact / (0.004 + labDistance(lab[color], lab[own]))
      if (score > bestScore) {
        bestScore = score
        best = color
      }
    }
    const limit =
      island.length === 1 ? 0.06 : 0.028 / Math.sqrt(Math.max(1, island.length / scale / 3))
    if (labDistance(lab[best], lab[own]) < limit) for (const i of island) indices[i] = best
  }
  return indices
}

// A lone pixel whose lightness sits between its neighbours is an anti-aliasing leftover;
// an extreme one is real detail and stays.
export function removeBlendedPixels(indices: Indices, lab: Lab[], width: number, height: number) {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const own = indices[i]
      if (own < 0) continue
      let darkest = 9
      let lightest = -9
      let closest = -1
      let closestDistance = 9
      let hasTwin = false
      for (let j = -1; j <= 1 && !hasTwin; j++) {
        for (let q = -1; q <= 1; q++) {
          if ((!j && !q) || x + q < 0 || y + j < 0 || x + q >= width || y + j >= height) continue
          const color = indices[i + j * width + q]
          if (color < 0) continue
          if (color === own) {
            hasTwin = true
            break
          }
          darkest = Math.min(darkest, lab[color][0])
          lightest = Math.max(lightest, lab[color][0])
          const distance = labDistance(lab[color], lab[own])
          if (distance < closestDistance) {
            closestDistance = distance
            closest = color
          }
        }
      }
      if (!hasTwin && closest >= 0 && lab[own][0] > darkest && lab[own][0] < lightest) {
        indices[i] = closest
      }
    }
  }
}
