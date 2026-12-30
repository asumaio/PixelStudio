/** Cleaning of the painted bands. */

import { labDistance } from '../color/space'
import { borderingValues, floodRegion } from '../grid'
import { TUNING } from '../tuning'

// bands with clean margins instead of noise: border pixels follow the local majority
export function cleanBandEdges(
  ids: any,
  used,
  { width, height }: { width: number; height: number },
) {
  const votes = new Uint16Array(used.length)
  for (let pass = 0; pass < 3; pass++) {
    const result = ids.slice()
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x
        const own = ids[i]
        if (own < 0) continue
        const inside =
          (x + 1 >= width || ids[i + 1] === own) &&
          (!x || ids[i - 1] === own) &&
          (y + 1 >= height || ids[i + width] === own) &&
          (!y || ids[i - width] === own)
        if (inside) continue
        const seen = []
        let best = own
        for (let j = Math.max(0, y - 2); j <= Math.min(height - 1, y + 2); j++) {
          for (let q = Math.max(0, x - 2); q <= Math.min(width - 1, x + 2); q++) {
            const id = ids[j * width + q]
            if (id >= 0 && !votes[id]++) seen.push(id)
          }
        }
        for (const id of seen) if (votes[id] > votes[best]) best = id
        for (const id of seen) votes[id] = 0
        result[i] = best
      }
    }
    ids = result
  }
  return ids
}

// small or thin bands join a neighbour, and each flat surface gets a single paint
export function mergeSmallBands(
  ids: any,
  used,
  pixels: any,
  inGradient,
  { width, count }: { width: number; count: number },
) {
  const minSize = Math.round(14 * Math.max(1, count / 2e5))
  const visited = new Uint8Array(count)
  const area = new Uint32Array(used.length)
  const colorSum = new Float64Array(used.length * 3)
  for (let i = 0; i < count; i++) {
    const id = ids[i]
    if (id < 0) continue
    area[id]++
    for (let c = 0; c < 3; c++) colorSum[id * 3 + c] += pixels[i * 3 + c]
  }
  const paintBand = (band: number[], id: number) => {
    for (const i of band) ids[i] = id
  }

  for (let seed = 0; seed < count; seed++) {
    if (visited[seed] || ids[seed] < 0) continue
    const own = ids[seed]
    const band = floodRegion(seed, visited, width, count, (j: number) => ids[j] === own)
    const touching = borderingValues(band, ids, width, count)

    let interior = 0
    for (const i of band) {
      const x = i % width
      if (
        x &&
        x < width - 1 &&
        i >= width &&
        i + width < count &&
        ids[i - 1] === own &&
        ids[i + 1] === own &&
        ids[i - width] === own &&
        ids[i + width] === own
      ) {
        interior++
      }
    }
    const tiny = band.length < minSize
    const thin = interior < band.length * 0.3 // strips are anti-aliasing leftovers, not zones

    if (band.length >= minSize * 4 && !thin) {
      // flat surface: one decision only, solid or patterned, never patches of both
      const similar = similarNeighbor(band, own, touching)
      if (similar >= 0) paintBand(band, similar)
      continue
    }
    let best = -1
    let bestScore = 0
    for (const [id, contact] of touching) {
      const s = contact / (0.002 + labDistance(used[id].lab, used[own].lab))
      if (s > bestScore) {
        bestScore = s
        best = id
      }
    }
    const limit = thin ? 0.03 : tiny ? 0.02 : 0.007
    if (best >= 0 && labDistance(used[best].lab, used[own].lab) < limit) paintBand(band, best)
    else if (tiny) paintBand(band, -1)
  }

  // a neighbouring paint of the same family that the whole band could use instead, or -1
  function similarNeighbor(band, own, touching) {
    let gradientPixels = 0
    const average = [0, 0, 0]
    for (const i of band) {
      gradientPixels += inGradient[i]
      for (let c = 0; c < 3; c++) average[c] += pixels[i * 3 + c]
    }
    if (gradientPixels > band.length * 0.5) return -1

    const mine = used[own].recipe
    let result = -1
    let closest = TUNING.shading.flatSurfaceMergeLimit
    for (const [id, contact] of touching) {
      const other = used[id].recipe
      const shareColor =
        other[0] === mine[0] ||
        (other[2] && other[1] === mine[0]) ||
        (mine[2] && (mine[1] === other[0] || (other[2] && mine[1] === other[1])))
      if (!shareColor || contact < Math.sqrt(band.length) * 0.4) continue
      // when in doubt the solid colour wins
      const tooSmall = !mine[2]
        ? area[id] * 0.4 < area[own]
        : area[id] < area[own] * (other[2] ? 1 : 0.4)
      if (tooSmall) continue
      let distance = 0
      for (let c = 0; c < 3; c++) {
        distance += (colorSum[id * 3 + c] / area[id] - average[c] / band.length) ** 2
      }
      if (distance < closest) {
        closest = distance
        result = id
      }
    }
    return result
  }
}
