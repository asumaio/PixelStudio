/**
 * Turns the per-pixel colour mix into shading drawn like by hand: dots only in calm areas, in
 * bands with clean edges; details, lines and letters keep the solid colour.
 */

import { createColorMatcher } from '../color/matcher'
import { rgbToLab } from '../color/space'
import { measureTexture } from '../detail/prepare'
import { floodRegion, neighbors4 } from '../grid'
import { isGreyPaint } from '../image/greys'
import { TUNING } from '../tuning'
import type { ConvertResult, EngineOptions, Pixels, Rgb } from '../types'
import { smoothGradients } from './analyse'
import { closestPaint, listPaints } from './mix'

// Rewrites `result.shading` in place.
export function tidyMixes(result: ConvertResult, rgb: Rgb[], options: EngineOptions) {
  const { source, indices, shading, width, height } = result
  const count = width * height
  const pixels = smoothGradients(source, { width, height, count, indices })
  const { texture, strongTexture, greyTexture } = TUNING.mix
  const faintest = rgb.every(isGreyPaint) ? greyTexture : texture
  const grainy = [faintest, strongTexture]
  const { inside, grain } = findCalmPixels(source, pixels, indices, width, height, grainy)

  const paints = listPaints(rgb, options.shadeStrength || 1)
  const match = createColorMatcher(options)
  const colourAt = (i: number) => [pixels[i * 3], pixels[i * 3 + 1], pixels[i * 3 + 2]]
  const cache = new Map<number, number>()
  let ids = new Int32Array(count).fill(-1)
  for (let i = 0; i < count; i++) {
    if (!inside[i] || grain[i]) continue
    const c = colourAt(i)
    const key =
      Math.round(c[0] * 160) * 65536 +
      Math.round((c[1] + 0.5) * 160) * 256 +
      Math.round((c[2] + 0.5) * 160)
    let id = cache.get(key)
    if (id === undefined) {
      id = paints.indexOf(closestPaint(paints, c, match, options.lightnessWeight))
      cache.set(key, id)
    }
    ids[i] = id
  }

  for (let pass = 0; pass < 3; pass++) ids = majority(ids, width, height)
  mergeSmallPatches(ids, width, count, (i, id) => match(colourAt(i), paints[id].lab))
  reachEdges(ids, pixels, grain, indices, width)
  const roomy = findRoomForDots(ids, width, height, (id) => paints[id].level > 0)

  for (let i = 0; i < count; i++) {
    // fur, grain and foliage keep the pixel-by-pixel mix: bands would erase their strokes
    if (indices[i] < 0 || grain[i]) continue
    const paint = paints[ids[i]]
    if (paint && (!paint.level || roomy[i])) {
      shading.primary[i] = paint.a
      shading.secondary[i] = paint.b
      shading.level[i] = paint.level
      continue
    }
    // a line or a letter gets the clean solid colour; a strip too thin for dots, the nearer of its two
    shading.primary[i] = !paint ? indices[i] : paint.level > 4 ? paint.b : paint.a
    shading.secondary[i] = -1
    shading.level[i] = 0
  }
}

// `inside`: pixels away from any edge or line; `grain`: fine texture, not as strong as a line
function findCalmPixels(
  source: Pixels,
  pixels: Float32Array,
  indices: ArrayLike<number>,
  width: number,
  height: number,
  [weakest, strongest]: number[],
) {
  const count = width * height
  // grain and texture are read from the unsmoothed picture: dots and bands would flatten them
  const raw = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    if (indices[i] >= 0) {
      raw.set(rgbToLab(source[i * 4], source[i * 4 + 1], source[i * 4 + 2]), i * 3)
    }
  }
  const opaque = Uint8Array.from({ length: count }, (_, i) => (indices[i] >= 0 ? 1 : 0))
  const texture = measureTexture(raw, opaque, { width, height, count })
  const edge = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    if (indices[i] < 0) continue
    for (const j of neighbors4(i, width, count)) {
      if (j < 0 || indices[j] < 0) continue
      let step = 0
      for (let c = 0; c < 3; c++) step += (pixels[j * 3 + c] - pixels[i * 3 + c]) ** 2
      if (step > TUNING.mix.edge) edge[i] = 1
    }
  }
  const inside = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    if (indices[i] < 0 || edge[i]) continue
    inside[i] = neighbors4(i, width, count).every((j) => j < 0 || !edge[j]) ? 1 : 0
  }
  const grain = Uint8Array.from(texture, (v) => (v > weakest && v < strongest ? 1 : 0))
  return { inside, grain }
}

// each calm pixel takes the paint most common around it, so that band edges run clean
function majority(ids: Int32Array, width: number, height: number) {
  const result = ids.slice()
  const votes = new Map<number, number>()
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      if (ids[i] < 0) continue
      votes.clear()
      for (let v = Math.max(0, y - 2); v <= Math.min(height - 1, y + 2); v++) {
        for (let u = Math.max(0, x - 2); u <= Math.min(width - 1, x + 2); u++) {
          const id = ids[v * width + u]
          if (id >= 0) votes.set(id, (votes.get(id) ?? 0) + 1)
        }
      }
      let best = ids[i]
      let most = votes.get(best)!
      for (const [id, n] of votes) {
        if (n > most) {
          best = id
          most = n
        }
      }
      result[i] = best
    }
  }
  return result
}

// stray patches join the neighbouring paint that suits them best
function mergeSmallPatches(
  ids: Int32Array,
  width: number,
  count: number,
  cost: (i: number, id: number) => number,
) {
  const visited = new Uint8Array(count)
  for (let seed = 0; seed < count; seed++) {
    if (visited[seed] || ids[seed] < 0) continue
    const own = ids[seed]
    const patch = floodRegion(seed, visited, width, count, (j: number) => ids[j] === own)
    if (patch.length >= TUNING.mix.minBand) continue
    const around = new Set<number>()
    for (const i of patch) {
      for (const j of neighbors4(i, width, count)) {
        if (j >= 0 && ids[j] >= 0 && ids[j] !== own) around.add(ids[j])
      }
    }
    let best = own
    let bestCost = Number.POSITIVE_INFINITY
    for (const id of around) {
      let total = 0
      for (const i of patch) total += cost(i, id)
      if (total < bestCost) {
        best = id
        bestCost = total
      }
    }
    for (const i of patch) ids[i] = best
  }
}

// the margin left beside lines is the same surface as the band next to it: no solid halo there
function reachEdges(
  ids: Int32Array,
  pixels: Float32Array,
  grain: Uint8Array,
  indices: ArrayLike<number>,
  width: number,
) {
  for (let pass = 0; pass < 3; pass++) {
    const before = ids.slice()
    for (let i = 0; i < ids.length; i++) {
      if (before[i] >= 0 || indices[i] < 0 || grain[i]) continue
      let closest = TUNING.mix.edge
      for (const j of neighbors4(i, width, ids.length)) {
        if (j < 0 || before[j] < 0) continue
        let step = 0
        for (let c = 0; c < 3; c++) step += (pixels[j * 3 + c] - pixels[i * 3 + c]) ** 2
        if (step < closest) {
          closest = step
          ids[i] = before[j]
        }
      }
    }
  }
}

// a pattern needs a 3x3 square to read as a colour; thinner strips stay solid
function findRoomForDots(
  ids: Int32Array,
  width: number,
  height: number,
  isPattern: (id: number) => boolean,
) {
  const room = new Uint8Array(ids.length)
  const dotted = (i: number) => ids[i] >= 0 && isPattern(ids[i])
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      const square = [-width - 1, -width, -width + 1, -1, 0, 1, width - 1, width, width + 1]
      if (square.every((d) => dotted(i + d))) for (const d of square) room[i + d] = 1
    }
  }
  // the pattern also reaches the frame of the picture
  for (let i = 0; i < ids.length; i++) {
    if (!dotted(i) || room[i]) continue
    const x = i % width
    const y = (i / width) | 0
    if (x && y && x < width - 1 && y < height - 1) continue
    if (neighbors4(i, width, ids.length).some((j) => j >= 0 && room[j] && ids[j] === ids[i])) {
      room[i] = 1
    }
  }
  return room
}
