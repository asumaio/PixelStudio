/** Splitting the image into zones of one colour. */

import { borderingValues, floodRegion } from '../grid'
import { TUNING } from '../tuning'
import type { Lab } from '../types'
import { pixelGap, zoneDistance } from './distance'

// Step 3: the image's own colours (k-means over a histogram).
export function findZoneColors(
  pixels: Float32Array,
  opaque: Uint8Array,
  count: number,
  { isPixelArt, detail },
) {
  const bins = new Map()
  const steps = isPixelArt ? 400 : 70
  for (let i = 0; i < count; i++) {
    if (!opaque[i]) continue
    const key =
      Math.round(pixels[i * 3] * steps) * 1048576 +
      Math.round((pixels[i * 3 + 1] + 0.5) * steps * 1.4) * 1024 +
      Math.round((pixels[i * 3 + 2] + 0.5) * steps * 1.4)
    let bin = bins.get(key)
    if (!bin) bins.set(key, (bin = [0, 0, 0, 0]))
    bin[0]++
    for (let c = 0; c < 3; c++) bin[c + 1] += pixels[i * 3 + c]
  }
  const samples = [...bins.values()].map(([n, l, a, b]) => ({
    weight: n ** 0.6,
    n,
    lab: [l / n, a / n, b / n],
  }))

  // pixel art with few colours: keep them exactly
  if (isPixelArt && samples.length <= 96) return samples.map((s) => s.lab.slice())

  // first centres: the most common colour, then whatever is furthest from those chosen
  const maxColors = Math.min(TUNING.painter.maxZoneColors, 41 + 5 * detail)
  let centers = []
  const distanceToCenters = new Float64Array(samples.length).fill(9)
  let pick = samples.reduce((best, s, i) => (s.n > samples[best].n ? i : best), 0)
  while (centers.length < maxColors) {
    centers.push(samples[pick].lab.slice())
    let bestGain = 0
    let next = -1
    samples.forEach((s, i) => {
      distanceToCenters[i] = Math.min(
        distanceToCenters[i],
        zoneDistance(s.lab, centers[centers.length - 1]),
      )
      const rare = s.n < Math.max(3, count * 2e-5)
      const gain = distanceToCenters[i] * (rare ? 0 : s.weight)
      if (gain > bestGain) {
        bestGain = gain
        next = i
      }
    })
    if (next < 0 || distanceToCenters[next] < 0.0009) break
    pick = next
  }

  for (let pass = 0; pass < 10; pass++) {
    const sums = centers.map(() => [0, 0, 0, 0])
    for (const sample of samples) {
      const closest = sums[closestCenter(sample.lab, centers)]
      closest[0] += sample.weight
      for (let c = 0; c < 3; c++) closest[c + 1] += sample.weight * sample.lab[c]
    }
    centers = centers.map((center, j) =>
      sums[j][0] ? [1, 2, 3].map((c) => sums[j][c] / sums[j][0]) : center,
    )
  }
  return centers
}

function closestCenter(lab: ArrayLike<number>, centers: Lab[]) {
  let best = 0
  let bestDistance = 9
  for (let j = 0; j < centers.length; j++) {
    const distance = zoneDistance(lab as Lab, centers[j])
    if (distance < bestDistance) {
      bestDistance = distance
      best = j
    }
  }
  return best
}

// Step 4: each pixel picks its zone, the same one closestCenter would give. The centres are sorted
// by lightness: searching outwards from the pixel's own lightness, a side stops as soon as the
// lightness difference alone is larger than the best distance found.
export function assignZones(pixels: Float32Array, opaque: Uint8Array, zoneColors: Lab[]) {
  const size = zoneColors.length
  const order = [...zoneColors.keys()].sort((i, j) => zoneColors[i][0] - zoneColors[j][0])
  const lightness = Float64Array.from(order, (i) => zoneColors[i][0])
  const greenRed = Float64Array.from(order, (i) => zoneColors[i][1])
  const blueYellow = Float64Array.from(order, (i) => zoneColors[i][2])

  const zones = new Int16Array(opaque.length).fill(-1)
  for (let i = 0; i < opaque.length; i++) {
    if (!opaque[i]) continue
    const l = pixels[i * 3]
    const a = pixels[i * 3 + 1]
    const b = pixels[i * 3 + 2]
    let above = 0
    for (let end = size; above < end; ) {
      const middle = (above + end) >> 1
      if (lightness[middle] < l) above = middle + 1
      else end = middle
    }
    let best = 0
    let bestDistance = 9
    for (let side = -1; side <= 1; side += 2) {
      for (let k = side < 0 ? above - 1 : above; k >= 0 && k < size; k += side) {
        const lightnessGap = (l - lightness[k]) ** 2
        if (lightnessGap > bestDistance) break
        const distance = lightnessGap + 2 * ((a - greenRed[k]) ** 2 + (b - blueYellow[k]) ** 2)
        // equally close: the centre that comes first wins
        if (distance < bestDistance || (distance === bestDistance && order[k] < best)) {
          bestDistance = distance
          best = order[k]
        }
      }
    }
    zones[i] = best
  }
  return zones
}

// the eight neighbours and how much each one counts
const STEP_X = [1, -1, 0, 0, 1, -1, 1, -1]
const STEP_Y = [0, 0, 1, -1, 1, 1, -1, -1]
const CLOSENESS = [1, 1, 1, 1, 0.6, 0.6, 0.6, 0.6]

// Clean margins: border pixels move to the zone their similar neighbours are in.
export function tidyZoneEdges(
  zones,
  pixels: Float32Array,
  zoneColors,
  width: number,
  height: number,
  borderCost: number,
) {
  const count = width * height
  // zones around one pixel, with the total weight of each; reused to avoid allocating
  const nearby = new Int32Array(9)
  const weights = new Float64Array(9)
  const own = [0, 0, 0] as Lab

  // most pixels are inside a zone: they are skipped before doing any weighing
  const isInside = (i: number, x: number, y: number) => {
    for (let n = 0; n < 8; n++) {
      const nx = x + STEP_X[n]
      const ny = y + STEP_Y[n]
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
      const zone = zones[ny * width + nx]
      if (zone >= 0 && zone !== zones[i]) return false
    }
    return true
  }

  for (let pass = 0; pass < 6; pass++) {
    let moved = 0
    for (let i = 0; i < count; i++) {
      if (zones[i] < 0) continue
      const x = i % width
      const y = (i / width) | 0
      if (isInside(i, x, y)) continue
      let found = 0
      let total = 0
      let hasOwn = false
      for (let n = 0; n < 8; n++) {
        const nx = x + STEP_X[n]
        const ny = y + STEP_Y[n]
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
        const p = ny * width + nx
        if (zones[p] < 0) continue
        const weight = CLOSENESS[n] / (1 + pixelGap(pixels, i, p) * TUNING.painter.edgeSharpness)
        let slot = 0
        while (slot < found && nearby[slot] !== zones[p]) slot++
        total += weight
        if (slot === found) {
          nearby[found] = zones[p]
          weights[found++] = weight
          if (zones[p] === zones[i]) hasOwn = true
        } else {
          weights[slot] += weight
        }
      }
      if (!hasOwn) {
        nearby[found] = zones[i]
        weights[found++] = 0
      }
      let best = zones[i]
      let bestCost = 99
      for (let c = 0; c < 3; c++) own[c] = pixels[i * 3 + c]
      for (let slot = 0; slot < found; slot++) {
        const zone = nearby[slot]
        const cost = zoneDistance(own, zoneColors[zone]) + borderCost * (total - weights[slot])
        if (cost < bestCost) {
          bestCost = cost
          best = zone
        }
      }
      if (best !== zones[i]) {
        zones[i] = best
        moved++
      }
    }
    if (moved < count * 0.0005) break
  }
}

// Small, barely visible leftovers join the neighbouring zone. `colors` gives the lab colour of each value.
export function absorbSmallZones(
  values,
  colors: Lab[],
  width: number,
  height: number,
  minSize: number,
  limit: number,
) {
  const count = width * height
  const visited = new Uint8Array(count)
  for (let seed = 0; seed < count; seed++) {
    if (visited[seed] || values[seed] < 0) continue
    const own = values[seed]
    const region = floodRegion(seed, visited, width, count, (j: number) => values[j] === own)
    if (region.length >= minSize) continue
    const touching = borderingValues(region, values, width, count)
    if (!touching.size) continue
    let best = -1
    let bestScore = 0
    for (const [value, contact] of touching) {
      const score = contact / (0.003 + zoneDistance(colors[value], colors[own]))
      if (score > bestScore) {
        bestScore = score
        best = value
      }
    }
    if (zoneDistance(colors[best], colors[own]) < limit / Math.sqrt(region.length)) {
      for (const i of region) values[i] = best
    }
  }
}
