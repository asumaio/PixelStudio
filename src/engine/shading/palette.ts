/** Building and selecting solid and two-colour paints. */

import { chroma, linearToSrgb, rgbToLab, srgbToLinear } from '../color/space'
import { pickGreedily } from '../pipeline/greedy'
import { TUNING } from '../tuning'
import type { ColorMatch, Lab, Rgb } from '../types'
import { contrastBetween, darkPenalty, isGrey, warmPenalty } from './criteria'

// every solid colour plus the regular 25, 50 and 75% mixes of two colours that look good together
export function buildPaints(
  lab: Lab[],
  rgb: Rgb[],
  { isFlat, shadeStrength }: { isFlat: boolean; shadeStrength: number },
) {
  const t = TUNING.shading
  const strength = shadeStrength || 1
  const linear = rgb.map((c) => c.map(srgbToLinear))
  // the colour the eye sees: an average in linear light
  const mixedColor = (a: number, b: number, level: number) =>
    rgbToLab(
      ...([0, 1, 2].map((c) =>
        linearToSrgb(linear[a][c] * (1 - level / 8) + (linear[b][c] * level) / 8),
      ) as Rgb),
    )
  // two very different hues side by side strain the eye
  const clash = (a: Lab, b: Lab) => {
    const hue = (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 - (chroma(a) - chroma(b)) ** 2
    const bothWarm = a[1] > 0 && a[2] > 0 && b[1] > 0 && b[2] > 0
    return (
      t.twoHuePenalty * Math.max(0, hue) +
      (bothWarm ? t.chromaGapPenalty * Math.max(0, Math.abs(chroma(a) - chroma(b)) - 0.05) ** 2 : 0)
    )
  }

  const paints = []
  for (let a = 0; a < lab.length; a++) {
    paints.push({
      recipe: [a, -1, 0],
      lab: lab[a],
      penalty: 0,
      patternPenalty: 0,
      hasGrey: 0,
    })
    for (let b = 0; b < lab.length; b++) {
      // a is the lighter of the two
      if (a === b || lab[a][0] < lab[b][0] || (lab[a][0] === lab[b][0] && a > b)) continue
      const gap =
        contrastBetween(lab[a], lab[b]) +
        6 * ((lab[a][1] - lab[b][1]) ** 2 + (lab[a][2] - lab[b][2]) ** 2) +
        clash(lab[a], lab[b])
      if (gap > 0.26) continue
      for (const level of [2, 4, 6]) {
        paints.push({
          recipe: [a, b, level],
          lab: mixedColor(a, b, level),
          penalty:
            ((isFlat ? 0.008 : 0.017) * gap +
              (level === 4 ? 0 : 0.0003) +
              t.lightnessGapPenalty * Math.max(0, lab[a][0] - lab[b][0] - 0.12) ** 2) /
            strength,
          hasGrey: isGrey(lab[a]) || isGrey(lab[b]) ? 1 : 0,
          patternPenalty: (isFlat ? 0.0002 : t.patternPenalty) / strength,
        })
      }
    }
  }
  return paints
}

// groups pixels of nearly the same colour (gradient and flat pixels apart)
export function groupImageColors(pixels: any, hard, inGradient) {
  const bins = new Map()
  const groupOf = new Int32Array(hard.length).fill(-1)
  const groups = []
  for (let i = 0; i < hard.length; i++) {
    if (hard[i]) continue
    const p = i * 3
    const key =
      Math.round(pixels[p] * 90) * 65536 +
      Math.round((pixels[p + 1] + 0.5) * 90) * 256 +
      Math.round((pixels[p + 2] + 0.5) * 90) +
      inGradient[i] * 16777216
    let g = bins.get(key)
    if (g === undefined) {
      bins.set(key, (g = groups.length))
      groups.push({ n: 0, sum: [0, 0, 0], patternWeight: inGradient[i] ? 0.25 : 1 })
    }
    const group = groups[g]
    group.n++
    group.sum[0] += pixels[p]
    group.sum[1] += pixels[p + 1]
    group.sum[2] += pixels[p + 2]
    groupOf[i] = g
  }
  for (const group of groups) group.lab = group.sum.map((v) => v / group.n)
  return { groups, groupOf }
}

// returns score(group, paint): the cost of painting that group of pixels that way
export function createPaintScorer(lab: Lab[], match: ColorMatch) {
  const tinge = (c: Lab, paint: any) =>
    paint.penalty && chroma(c) < 0.024 && c[2] > 0.001
      ? TUNING.shading.greyTingePenalty *
        Math.min(0.1, Math.abs(chroma(lab[paint.recipe[0]]) - chroma(lab[paint.recipe[1]])))
      : 0
  return (group, paint: any) => {
    const c = group.lab
    return (
      match(c, paint.lab) +
      paint.penalty +
      paint.patternPenalty * group.patternWeight +
      tinge(c, paint) +
      (paint.penalty
        ? darkPenalty(c, group.patternWeight) +
          (paint.lab[0] < c[0] - 0.035 ? paint.hasGrey * warmPenalty(c) : 0)
        : 0)
    )
  }
}

// a small, coherent set of paints, so shadows always reuse the same pairs
export function selectPaints(
  paints,
  groups,
  count: number,
  score: (group: any, paint: any) => number,
  { lightnessWeight }: { lightnessWeight: number },
) {
  // the three best paints of every group of colours
  const shortlist = new Set()
  for (const group of groups) {
    const top = [
      [9, 0],
      [9, 0],
      [9, 0],
    ]
    for (let k = 0; k < paints.length; k++) {
      const paint = paints[k]
      const l = paint.lab[0] - group.lab[0]
      // quick rejection before the full score
      const atLeast =
        lightnessWeight * l * l + paint.penalty + paint.patternPenalty * group.patternWeight
      if (atLeast > top[2][0]) continue
      const s = score(group, paint)
      if (s < top[2][0]) {
        top[2] = [s, k]
        top.sort((x, y) => x[0] - y[0])
      }
    }
    for (const [, k] of top) shortlist.add(k)
  }

  const options = [...shortlist].map((k: number) => paints[k])
  const biggest = groups
    .slice()
    .sort((a: any, b: any) => b.n - a.n)
    .slice(0, 1200)
  const costs = options.map((paint) => Float32Array.from(biggest, (group) => score(group, paint)))
  const bestCost = new Float32Array(biggest.length).fill(1)
  const selected = []
  const select = (k: number) => {
    selected.push(options[k])
    costs[k].forEach((v, i) => {
      if (v < bestCost[i]) bestCost[i] = v
    })
  }

  // large areas always get the right colour
  for (let i = 0; i < Math.min(10, biggest.length); i++) {
    if (biggest[i].n < count * 0.02) break
    let best = 0
    for (let k = 1; k < options.length; k++) if (costs[k][i] < costs[best][i]) best = k
    if (!selected.includes(options[best])) select(best)
  }
  // then whatever improves the rest of the image the most, while it is still worth it
  let largestGain = 0
  const limit = Math.min(48, options.length)
  if (selected.length < limit) {
    const table = new Float32Array(options.length * biggest.length)
    costs.forEach((cost, k) => table.set(cost, k * biggest.length))
    const weights = Float64Array.from(biggest, (group: any) => Math.sqrt(group.n))
    // a paint already selected cannot gain anything more, so none needs to be left out
    pickGreedily(
      table,
      options.length,
      bestCost,
      weights,
      new Uint8Array(options.length),
      0,
      (pick, gain) => {
        largestGain = Math.max(largestGain, gain)
        if (selected.length > 5 && gain < largestGain * 0.0002) return false
        selected.push(options[pick])
        return selected.length < limit
      },
    )
  }
  return selected
}
