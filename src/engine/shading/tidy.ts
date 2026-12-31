/**
 * Turns the per-pixel colour mix into shading drawn like by hand: dots only in calm areas, in
 * bands with clean edges; details, lines and letters keep the solid colour.
 */

import { rgbToLab } from '../color/space'
import { measureTexture } from '../detail/prepare'
import { floodRegion, neighbors4 } from '../grid'
import { isGreyPaint } from '../image/greys'
import { TUNING } from '../tuning'
import type { ConvertResult, EngineOptions, Lab, Pixels, Rgb } from '../types'
import { smoothGradients } from './analyse'
import { closestPaint, listPaints, type Paint } from './mix'

// Rewrites `result.shading` in place.
export function tidyMixes(result: ConvertResult, rgb: Rgb[], options: EngineOptions) {
  const { source, indices, shading, width, height } = result
  const count = width * height
  const pixels = smoothGradients(source, { width, height, count, indices }, TUNING.mix.smoothing)
  const { texture, strongTexture, greyTexture } = TUNING.mix
  const faintest = rgb.every(isGreyPaint) ? greyTexture : texture
  const grainy = [faintest, strongTexture]
  const { inside, grain } = findCalmPixels(source, pixels, indices, width, height, grainy)

  // fur, grain and foliage keep the pixel-by-pixel mix: bands would erase their strokes
  const calm = Uint8Array.from(inside, (v, i) => (v && !grain[i] ? 1 : 0))
  const open = Uint8Array.from(grain, (v, i) => (!v && indices[i] >= 0 ? 1 : 0))
  const { paints, ids, roomy } = paintBands(pixels, calm, open, rgb, options, {
    width,
    height,
    minGain: TUNING.mix.minGain,
    reach: TUNING.mix.reach,
    blendFrom: TUNING.mix.blendFrom,
  })

  for (let i = 0; i < count; i++) {
    if (indices[i] < 0 || grain[i]) continue
    const paint = paints[ids[i]]
    if (paint && (!paint.level || roomy[i])) {
      shading.primary[i] = paint.a
      shading.secondary[i] = paint.b
      shading.level[i] = paint.level
      continue
    }
    // a line or a letter gets the clean solid colour; a strip too thin for dots, the nearer of its two
    shading.primary[i] = !paint ? indices[i] : paint.a
    shading.secondary[i] = -1
    shading.level[i] = 0
  }
}

export interface BandStyle {
  width: number
  height: number
  /** how much better than one colour a checkered area has to look */
  minGain: number
  /** pixels a checkerboard reaches from the line where two bands meet */
  reach: number
  /** how far towards the other colour a pixel is before it is checkered */
  blendFrom: number
}

// Flat bands of one paint each, with checkerboard where two bands of a gradient meet.
// `calm` pixels choose the paints; the bands then grow into the `open` ones beside them.
export function paintBands(
  pixels: Float32Array,
  calm: Uint8Array,
  open: Uint8Array,
  rgb: Rgb[],
  options: EngineOptions,
  { width, height, minGain, reach, blendFrom }: BandStyle,
) {
  const count = width * height
  const paints = listPaints(rgb, options.shadeStrength || 1)
  const solids = paints.filter((paint) => !paint.level)
  const match = bandMatcher(options)
  // 0.7 is the lightness weight of the "balanced" matching
  const light = options.lightnessWeight / 0.7
  const colourAt = (i: number) => [pixels[i * 3], pixels[i * 3 + 1], pixels[i * 3 + 2]]
  const cache = new Map<number, number>()
  let ids = new Int32Array(count).fill(-1)
  for (let i = 0; i < count; i++) {
    if (!calm[i]) continue
    const c = colourAt(i)
    const key =
      Math.round(c[0] * 160) * 65536 +
      Math.round((c[1] + 0.5) * 160) * 256 +
      Math.round((c[2] + 0.5) * 160)
    let id = cache.get(key)
    if (id === undefined) {
      // a whole area is checkered only when no single colour comes close to it
      let best = closestPaint(paints, c, match, light)
      if (best.level) {
        const solid = closestPaint(solids, c, match, light)
        const alone = match(c, solid.lab)
        const mixed = match(c, best.lab) + best.penalty
        if (
          (alone - mixed) * (options.shadeStrength || 1) < minGain ||
          mixed > alone * TUNING.mix.maxRatio
        )
          best = solid
      }
      id = paints.indexOf(best)
      cache.set(key, id)
    }
    ids[i] = id
  }

  const cost = (i: number, id: number) => match(colourAt(i), paints[id].lab)
  for (let pass = 0; pass < 3; pass++) ids = majority(ids, width, height, cost)
  mergeSmallPatches(ids, width, count, cost)
  reachEdges(ids, pixels, open, width)
  blendBands(ids, paints, pixels, width, height, reach, blendFrom)
  const roomy = findRoomForDots(ids, width, height, (id) => paints[id].level > 0)
  return { paints, ids, roomy }
}

// Plain distance in OKLab, so that flat areas take the colour that really is closest. What it may
// not do is change the hue, or paint a greyish surface with a colourful paint.
function bandMatcher({ lightnessWeight, chromaWeight }: EngineOptions) {
  const light = lightnessWeight / 0.7
  return (wanted: Lab, paint: Lab) => {
    const ab = (wanted[1] - paint[1]) ** 2 + (wanted[2] - paint[2]) ** 2
    const wantedChroma = Math.hypot(wanted[1], wanted[2])
    const paintChroma = Math.hypot(paint[1], paint[2])
    const hue = Math.max(0, ab - (paintChroma - wantedChroma) ** 2)
    const loud = Math.max(0, paintChroma - wantedChroma - 0.012) ** 2
    // nor does a clearly coloured surface turn grey
    const faded = Math.max(0, wantedChroma - paintChroma - 0.02) ** 2
    // a pure grey (a black and white photo) is never painted brown or blue
    const tinted = wantedChroma < 0.008 && paintChroma > 0.02 ? 0.01 : 0
    // a navy sky does not turn violet
    const violet = wanted[2] < -0.04 && paint[1] - wanted[1] > 0.025 ? 0.006 : 0
    return (
      violet +
      tinted +
      light * (wanted[0] - paint[0]) ** 2 +
      chromaWeight * ab +
      TUNING.mix.hueDrift * hue +
      TUNING.mix.louder * loud +
      TUNING.mix.fainter * faded
    )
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
// A pixel its neighbours' paint would suit much worse is a detail (an eye, a button): it stays.
function majority(
  ids: Int32Array,
  width: number,
  height: number,
  cost: (i: number, id: number) => number,
) {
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
      if (best !== ids[i] && cost(i, best) - cost(i, ids[i]) < TUNING.mix.detail) result[i] = best
    }
  }
  return result
}

// Where two solid bands of one gradient meet, the artist lays a checkerboard of both colours
// over the pixels whose own colour is about halfway between them.
function blendBands(
  ids: Int32Array,
  paints: Paint[],
  pixels: Float32Array,
  width: number,
  height: number,
  reach: number,
  blendFrom: number,
) {
  const { minNeighbour } = TUNING.mix
  const count = width * height
  const checker = new Map<string, number>()
  paints.forEach((paint, id) => {
    if (paint.level === 4) {
      checker.set(`${paint.a},${paint.b}`, id)
      checker.set(`${paint.b},${paint.a}`, id)
    }
  })
  const solid = new Map<number, Lab>()
  for (const paint of paints) if (!paint.level) solid.set(paint.a, paint.lab)

  const partner = new Int32Array(count).fill(-1) // id of the checkerboard this pixel may take
  const distance = new Uint8Array(count)
  let front: number[] = []
  const reaches = (i: number, own: Paint, other: Paint) => {
    const mixed = checker.get(`${own.a},${other.a}`)
    if (mixed === undefined || partner[i] >= 0) return
    partner[i] = mixed
    front.push(i)
  }
  // only a real band pulls a checkerboard: islands would draw diamonds around themselves
  const size = new Int32Array(count)
  const visited = new Uint8Array(count)
  for (let seed = 0; seed < count; seed++) {
    if (visited[seed] || ids[seed] < 0) continue
    const band = floodRegion(seed, visited, width, count, (j: number) => ids[j] === ids[seed])
    for (const i of band) size[i] = band.length
  }
  const other = new Int32Array(count).fill(-1)
  for (let i = 0; i < count; i++) {
    if (ids[i] < 0 || paints[ids[i]].level) continue
    for (const j of neighbors4(i, width, count)) {
      if (j < 0 || ids[j] < 0 || ids[j] === ids[i] || paints[ids[j]].level) continue
      if (size[j] < minNeighbour) continue
      other[i] = ids[j]
      reaches(i, paints[ids[i]], paints[ids[j]])
      break
    }
  }
  for (let step = 1; step < reach && front.length; step++) {
    const next: number[] = []
    for (const i of front) {
      for (const j of neighbors4(i, width, count)) {
        if (j < 0 || partner[j] >= 0 || ids[j] !== ids[i]) continue
        partner[j] = partner[i]
        other[j] = other[i]
        distance[j] = step
        next.push(j)
      }
    }
    front = next
  }
  const result = ids.slice()
  for (let i = 0; i < count; i++) {
    if (partner[i] < 0) continue
    const p = solid.get(paints[ids[i]].a)!
    const q = solid.get(paints[other[i]].a)!
    let dot = 0
    let length = 0
    for (let c = 0; c < 3; c++) {
      dot += (pixels[i * 3 + c] - p[c]) * (q[c] - p[c])
      length += (q[c] - p[c]) ** 2
    }
    if (dot > length * blendFrom) result[i] = partner[i]
  }
  ids.set(result)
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
    let worse = 0
    for (const i of patch) worse += cost(i, best) - cost(i, own)
    // lone pixels always go; a few that stand out together are a detail
    if (patch.length >= 4 && worse > patch.length * TUNING.mix.detail) continue
    for (const i of patch) ids[i] = best
  }
}

// the margin left beside lines is the same surface as the band next to it: no solid halo there
function reachEdges(ids: Int32Array, pixels: Float32Array, open: Uint8Array, width: number) {
  for (let pass = 0; pass < 3; pass++) {
    const before = ids.slice()
    for (let i = 0; i < ids.length; i++) {
      if (before[i] >= 0 || !open[i]) continue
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
