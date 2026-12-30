/** Choice of the paints of all zones together. */

import { chroma } from '../color/space'
import { TUNING } from '../tuning'
import type { ColorMatch, Lab } from '../types'
import { zoneDistance } from './distance'

// Step 5: one paint per zone, faithful in colour and, together,
// with the same contrast between neighbouring zones as in the image.
export function choosePaints(
  zones,
  zoneColors,
  lab: Lab[],
  match: ColorMatch,
  width: number,
  height: number,
  isPixelArt: boolean,
) {
  const t = TUNING.painter
  const count = width * height
  const n = zoneColors.length
  const area = new Float64Array(n)
  const contact = new Float64Array(n * n)
  for (let i = 0; i < count; i++) {
    if (zones[i] < 0) continue
    area[zones[i]]++
    for (const p of [(i + 1) % width ? i + 1 : -1, i + width < count ? i + width : -1]) {
      if (p >= 0 && zones[p] >= 0 && zones[p] !== zones[i]) {
        contact[zones[i] * n + zones[p]]++
        contact[zones[p] * n + zones[i]]++
      }
    }
  }

  // red never drifts to green, blue never drifts to yellow
  const hueDrift = (wanted: Lab, paint: Lab) => {
    let penalty = 0
    for (const axis of [1, 2]) {
      const lost = wanted[axis] > 0 ? wanted[axis] - paint[axis] : paint[axis] - wanted[axis]
      const skyBlue = wanted[2] < 0 && wanted[0] > 0.8
      if (lost > 0.008) {
        penalty += (axis === 1 ? 1 : skyBlue ? 1.2 : 0.4) * (lost - 0.008) ** 2
      }
    }
    penalty *= t.hueDriftWeight
    const wantedChroma = chroma(wanted)
    const paintChroma = chroma(paint)
    if (paintChroma > wantedChroma + 0.03 && wanted[0] < 0.7 && wanted[2] > 0 && !isPixelArt) {
      penalty += 5 * (paintChroma - wantedChroma - 0.03) ** 2
    }
    if (
      wanted[0] > 0.6 &&
      wanted[1] > 0.004 &&
      wanted[2] > 0.004 &&
      wantedChroma > 0.016 &&
      paintChroma < 0.012
    ) {
      penalty += 0.03
    }
    return penalty
  }
  const cost = zoneColors.map((c) => lab.map((l) => match(c, l) + hueDrift(c, l)))
  const weight = Array.from(area, (a) => Math.sqrt(a))

  // neighbours of each zone, weighted by how long the shared border is
  const links = zoneColors.map(() => [])
  for (let k = 0; k < n; k++) {
    for (let j = 0; j < n; j++) {
      if (k !== j && contact[k * n + j] > 0) {
        const strength =
          (contact[k * n + j] / Math.sqrt(Math.min(area[k], area[j]))) *
          Math.sqrt(Math.min(weight[k], weight[j]))
        links[k].push([j, strength])
      }
    }
  }

  // penalty for painting zone k with p when its neighbour j is painted with r
  const pairCost = (k: number, p: number, j: number, r: number) => {
    const a = zoneColors[k]
    const b = zoneColors[j]
    const paintA = lab[p]
    const paintB = lab[r]
    const imageStep = a[0] - b[0]
    const paintStep = paintA[0] - paintB[0]
    let v =
      (paintStep - imageStep) ** 2 +
      t.pairChromaWeight *
        ((paintA[1] - paintB[1] - a[1] + b[1]) ** 2 + (paintA[2] - paintB[2] - a[2] + b[2]) ** 2)
    const excess =
      Math.hypot(paintA[1] - paintB[1], paintA[2] - paintB[2]) -
      1.2 * Math.hypot(a[1] - b[1], a[2] - b[2]) -
      0.012
    if (excess > 0) v += t.pairFamilyWeight * excess * excess // sibling tones stay in the family
    if (p === r) {
      v +=
        (isPixelArt ? t.pixelArtMergedFactor : 1) *
        t.mergedZonesWeight *
        Math.min(0.02, zoneDistance(a, b))
    } else if (paintStep * imageStep < 0 && Math.abs(imageStep) > 0.02) {
      v += 0.01 + 2 * Math.abs(paintStep * imageStep) // lightness keeps its order
    }
    return v
  }

  const slack = isPixelArt ? t.pixelArtFaithfulSlack : t.faithfulSlack
  const limit = cost.map((c) => Math.min(...c) * 1.6 + slack)
  const bySize = [...Array(n).keys()].sort((a, b) => area[b] - area[a])
  const paints = cost.map((c) => c.reduce((best, v, j) => (v < c[best] ? j : best), 0))
  // improve one zone at a time until nothing changes
  for (let pass = 0; pass < 20; pass++) {
    let changed = 0
    for (const k of bySize) {
      if (!area[k]) continue
      let best = paints[k]
      let bestCost = 1e9
      for (let p = 0; p < lab.length; p++) {
        if (cost[k][p] > limit[k]) continue
        let v = weight[k] * cost[k][p]
        if (v > bestCost) continue
        for (const [j, strength] of links[k]) {
          v += (isPixelArt ? 2 : 1) * strength * pairCost(k, p, j, paints[j])
          if (v > bestCost) break
        }
        if (v < bestCost - 1e-9) {
          bestCost = v
          best = p
        }
      }
      if (best !== paints[k]) {
        paints[k] = best
        changed++
      }
    }
    if (!changed) break
  }
  return paints
}
