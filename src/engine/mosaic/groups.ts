/** Groups the colours of the picture (k-means), so that each group gets one paint. */

import type { Lab } from '../types'
import { gap } from './colour'

const GROUPS = 28
const PASSES = 20
const SAMPLE = 20000

// the same "random" numbers on every run, so the same image always converts the same way
function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

export function nearestOf(centres: Lab[], colour: Lab) {
  let best = 0
  let bestGap = Number.POSITIVE_INFINITY
  for (let k = 0; k < centres.length; k++) {
    const distance = gap(centres[k], colour)
    if (distance < bestGap) {
      bestGap = distance
      best = k
    }
  }
  return best
}

export function groupColours(colours: Lab[]) {
  const random = seeded(7)
  const step = Math.max(1, Math.floor(colours.length / SAMPLE))
  const sample = colours.filter((_, i) => i % step === 0)

  // k-means++ start: each new centre tends to be far from the ones already chosen
  let centres = [sample[Math.floor(random() * sample.length)]]
  const distance = sample.map((c) => gap(c, centres[0]))
  while (centres.length < GROUPS) {
    let target = random() * distance.reduce((sum, d) => sum + d, 0)
    let pick = 0
    while (pick < sample.length - 1 && target >= distance[pick]) target -= distance[pick++]
    centres.push(sample[pick])
    for (let i = 0; i < sample.length; i++) {
      distance[i] = Math.min(distance[i], gap(sample[i], sample[pick]))
    }
  }

  for (let pass = 0; pass < PASSES; pass++) {
    const sums = centres.map(() => [0, 0, 0, 0])
    for (const colour of sample) {
      const sum = sums[nearestOf(centres, colour)]
      for (let c = 0; c < 3; c++) sum[c] += colour[c]
      sum[3]++
    }
    centres = sums.map((sum, k) =>
      sum[3] ? [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3]] : centres[k],
    )
  }
  return centres
}
