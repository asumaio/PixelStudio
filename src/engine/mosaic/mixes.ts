/** The paints of the checkerboard style: solid colours and dotted pairs of colours. */

import type { Lab, Rgb } from '../types'
import { gap, labOfLinear, linearRgb } from './colour'

export interface Mix {
  a: number
  b: number
  /** eighths of colour b: 0 (solid), 2 (dots) or 4 (checkerboard) */
  level: number
  lab: Lab
  /** how visible the pattern is; solid colours are preferred when close enough */
  penalty: number
}

const chromaOf = (lab: Lab) => Math.hypot(lab[1], lab[2])

// Only pairs that read as one colour: close in lightness and of related hue.
function blendsWell(p: Lab, q: Lab) {
  const dim = Math.max(p[0], q[0]) < 0.56
  if (Math.abs(p[0] - q[0]) > (dim ? 0.48 : 0.24) || gap(p, q) > (dim ? 0.2 : 0.06)) return false
  const cp = chromaOf(p)
  const cq = chromaOf(q)
  if (cp > 0.035 && cq > 0.035 && (p[1] * q[1] + p[2] * q[2]) / (cp * cq) < 0.72) return false
  const oneIsGrey = cp > 0.09 !== cq > 0.09 && Math.min(cp, cq) < 0.02
  return !(oneIsGrey && Math.min(p[0], q[0]) < 0.8)
}

export function listMixes(palette: Rgb[]) {
  const linear = palette.map(linearRgb)
  const labs = linear.map(labOfLinear)
  const mixes: Mix[] = labs.map((lab, a) => ({ a, b: a, level: 0, lab, penalty: 0 }))
  for (let a = 0; a < palette.length; a++) {
    for (let b = 0; b < palette.length; b++) {
      if (a === b || !blendsWell(labs[a], labs[b])) continue
      for (const level of [2, 4]) {
        const share = level / 8
        const mixed = linear[a].map((v, c) => v * (1 - share) + linear[b][c] * share)
        const penalty = gap(labs[a], labs[b]) * (level === 4 ? 0.12 : 0.08) + 0.00012
        mixes.push({ a, b, level, lab: labOfLinear(mixed), penalty })
      }
    }
  }
  return mixes
}

// The mix that looks most like `colour`. `taken` holds other groups and the paints they got:
// groups that look different must not end up the same, or shadows disappear.
// `strength` (1 = normal) is how willing we are to use dots.
export function closestMix(mixes: Mix[], colour: Lab, strength = 1, taken: [Lab, Mix][] = []) {
  const target = [colour[0], colour[1] * 1.12, colour[2] * 1.12]
  const chroma = chromaOf(target)
  const clashes = new Set(
    taken.filter(([other]) => gap(other, colour) > 0.0018).map(([, mix]) => mix),
  )
  let best = mixes[0]
  let bestScore = Number.POSITIVE_INFINITY
  for (const mix of mixes) {
    const lightness = (mix.lab[0] - target[0]) ** 2
    const ab = (mix.lab[1] - target[1]) ** 2 + (mix.lab[2] - target[2]) ** 2
    const own = chromaOf(mix.lab)
    let hue: number
    if (chroma > 0.012) {
      hue = 7 * Math.max(0, ab - (own - chroma) ** 2)
      if (own < 0.5 * chroma) hue += 2 * (chroma - own) ** 2
    } else {
      hue = 3 * own ** 2
    }
    let score = 1.2 * lightness + 1.4 * ab + hue + mix.penalty / strength ** 2
    // near black stays solid: dots there only look like noise
    if (mix.level && target[0] < 0.24) score += 0.08
    if (clashes.has(mix)) score += 0.006
    if (score < bestScore) {
      bestScore = score
      best = mix
    }
  }
  return best
}
