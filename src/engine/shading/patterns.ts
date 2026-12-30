/** Deciding which areas show a dot pattern. */

import { chroma } from '../color/space'
import { floodRegion, neighbors4 } from '../grid'
import { TUNING } from '../tuning'
import type { ColorMatch, Indices, Lab } from '../types'
import { isGrey, isWarmHighlight } from './criteria'

// Marks where dots are allowed: a pattern needs room to read as a colour.
export function findPatternAreas(
  ids: any,
  used,
  { width, height, count }: { width: number; height: number; count: number },
) {
  const isPattern = (i: number) => ids[i] >= 0 && used[ids[i]].recipe[2] > 0
  const dotted = new Uint8Array(count)
  // nothing on strips under 3 pixels: keep only what is covered by a full 3x3 square
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      let full = true
      for (let dy = -1; dy <= 1 && full; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!isPattern(i + dy * width + dx)) {
            full = false
            break
          }
        }
      }
      if (!full) continue
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) dotted[i + dy * width + dx] = 1
      }
    }
  }

  // zones too narrow stay solid: measure the largest square that fits in each
  if (TUNING.shading.minPatternWidth > 1) {
    const square = new Uint16Array(count)
    const visited = new Uint8Array(count)
    for (let i = 0; i < count; i++) {
      if (!dotted[i]) continue
      square[i] =
        i % width && i >= width
          ? 1 + Math.min(square[i - 1], square[i - width], square[i - width - 1])
          : 1
    }
    for (let seed = 0; seed < count; seed++) {
      if (visited[seed] || !dotted[seed]) continue
      const zone = floodRegion(
        seed,
        visited,
        width,
        count,
        (j: number) => dotted[j] && ids[j] === ids[seed],
      )
      let widest = 0
      for (const i of zone) if (square[i] > widest) widest = square[i]
      if (widest < TUNING.shading.minPatternWidth) for (const i of zone) dotted[i] = 0
    }
  }

  // tight corners next to an outline keep the zone pattern instead of falling back to solid
  for (let pass = 0; pass < 3; pass++) {
    const before = dotted.slice()
    for (let i = 0; i < count; i++) {
      if (dotted[i] || !isPattern(i)) continue
      const grows = neighbors4(i, width, count).some(
        (j) => j >= 0 && before[j] && ids[j] === ids[i],
      )
      if (grows) dotted[i] = 1
    }
  }
  return dotted
}

// anti-aliasing leftovers next to a zone join that zone (no halos around letters)
export function absorbEdgeLeftovers(
  ids: any,
  used,
  dotted,
  pixels: any,
  lab: Lab[],
  match: ColorMatch,
  image,
) {
  const { width, count, indices, protect } = image
  for (let pass = 0; pass < 10; pass++) {
    const before = ids.slice()
    for (let i = 0; i < count; i++) {
      if (before[i] >= 0 || indices[i] < 0 || protect?.[i]) continue
      const c = [pixels[i * 3], pixels[i * 3 + 1], pixels[i * 3 + 2]]
      let bestScore = match(c, lab[indices[i]]) * 0.9 + 0.0004
      let best = -1
      for (const j of neighbors4(i, width, count)) {
        if (j < 0 || before[j] < 0) continue
        const paint = used[before[j]]
        if (paint.recipe[2] && !dotted[j]) continue
        const s =
          paint.recipe[2] && indices[j] === indices[i] ? -1 : pass > 1 ? 9 : match(c, paint.lab)
        if (s < bestScore) {
          bestScore = s
          best = before[j]
        }
      }
      if (best >= 0) {
        ids[i] = best
        dotted[i] = 1
      }
    }
  }
}

// closed pockets between letters get the same pattern as that colour has elsewhere in the image
export function unifyPockets(
  ids: any,
  used,
  dotted,
  colorCount: number,
  { count, indices, protect }: { count: number; indices: Indices; protect: Uint8Array },
) {
  const paintsByColor = Array.from({ length: colorCount }, () => new Map())
  const total = new Uint32Array(colorCount)
  for (let i = 0; i < count; i++) {
    if (ids[i] >= 0 && indices[i] >= 0 && (dotted[i] || !used[ids[i]].recipe[2])) {
      total[indices[i]]++
      const paints = paintsByColor[indices[i]]
      paints.set(ids[i], (paints.get(ids[i]) || 0) + 1)
    }
  }
  // the pattern that dominates a colour, when there is one
  const usual = paintsByColor.map((paints, color) => {
    let best = -1
    let most = 0
    for (const [id, n] of paints) {
      if (n > most) {
        most = n
        best = id
      }
    }
    const dominant =
      best >= 0 && used[best].recipe[2] && most > total[color] * 0.8 && most > count * 0.1
    return dominant ? best : -1
  })
  for (let i = 0; i < count; i++) {
    const color = indices[i]
    if (color < 0 || usual[color] < 0 || ids[i] === usual[color]) continue
    if ((ids[i] < 0 || !dotted[i]) && !protect?.[i]) {
      ids[i] = usual[color]
      dotted[i] = 1
    }
  }
}

// whatever stayed solid follows the same rule: light skin never falls to grey
export function keepSkinWarm(
  primary,
  level: Uint8Array,
  pixels: any,
  lab: Lab[],
  match: ColorMatch,
  { count, indices, protect }: { count: number; indices: Indices; protect: Uint8Array },
) {
  const grey = lab.map(isGrey)
  for (let i = 0; i < count; i++) {
    const own = primary[i] >= 0 ? primary[i] : indices[i]
    if (own < 0 || level[i] || !grey[own] || protect?.[i]) continue
    const c = [pixels[i * 3], pixels[i * 3 + 1], pixels[i * 3 + 2]]
    const pink = c[0] > 0.72 && c[1] > 0.015 && chroma(c) > 0.021 && c[1] > Math.abs(c[2])
    const tan = isWarmHighlight(c) && chroma(c) >= 0.03 && c[2] >= Math.abs(c[1])
    if (!pink && !tan) continue
    let best = own
    let bestScore = 9
    for (let k = 0; k < lab.length; k++) {
      if (grey[k] || lab[k][0] >= 0.97) continue
      if (pink && !(lab[k][1] > 0.01 && chroma(lab[k]) < 0.09)) continue
      const s = match(c, lab[k])
      if (s < bestScore) {
        bestScore = s
        best = k
      }
    }
    primary[i] = best
  }
}
