/** Scoring how well a paint replaces a wanted colour. */

import { TUNING } from '../tuning'
import type { Lab } from '../types'
import { withKernels } from '../wasm/kernels'
import { chroma } from './space'

// Returns score(wanted, paint): how bad it is to use `paint` where the image has `wanted`.
// Lower is better. It is a distance plus penalties for the mistakes people notice most.
export function createColorMatcher({
  lightnessWeight,
  chromaWeight,
  softColors,
}: {
  lightnessWeight: number
  chromaWeight: number
  softColors: number
}) {
  const t = TUNING.match
  // the same wanted colour is usually scored against every paint: its chroma is worked out once
  let lastA = 0
  let lastB = 0
  let lastChroma = 0
  return (wanted: Lab, paint: Lab) => {
    if (wanted[1] !== lastA || wanted[2] !== lastB) {
      lastA = wanted[1]
      lastB = wanted[2]
      lastChroma = chroma(wanted)
    }
    const wantedChroma = lastChroma
    const paintChroma = chroma(paint)
    const abDistance = (wanted[1] - paint[1]) ** 2 + (wanted[2] - paint[2]) ** 2
    const hueDistance = Math.max(0, abDistance - (wantedChroma - paintChroma) ** 2)
    let score =
      lightnessWeight * (wanted[0] - paint[0]) ** 2 +
      chromaWeight * abDistance +
      t.hueWeight * hueDistance

    // a visible colour never turns into pure grey
    const warm = wanted[1] > 0.004 && wanted[2] > 0.004
    const visibleChroma = warm ? t.warmVisibleChroma : t.visibleChroma
    if (wantedChroma > visibleChroma && paintChroma < t.greyChroma) {
      score += (0.0015 + 0.12 * Math.min(wantedChroma - visibleChroma, 0.05)) * t.greyingFactor
    }
    // dark browns and purples never turn bluish grey
    if (wanted[0] < 0.45 && wantedChroma < 0.025 && wanted[1] > 0.002 && paint[2] < -0.012) {
      score += t.coldShadowPenalty
    }
    // warm yellow and orange never drift to green
    if (wanted[1] > 0.002 && wanted[2] > 0.02 && paint[1] < -0.008) {
      score += t.warmToGreenPenalty
    }
    // green and olive never turn brown
    if (
      wanted[2] > 0.008 &&
      wanted[1] < t.oliveRedLimit &&
      paint[1] > 0.004 &&
      paint[1] > paint[2] * 0.4
    ) {
      score += t.hueSwapPenalty
    }
    // brown and skin never turn burgundy
    if (
      wanted[1] > 0.004 &&
      wanted[2] > wanted[1] * 0.6 &&
      paint[1] > 0.02 &&
      paint[2] < paint[1] * 0.5
    ) {
      score += t.hueSwapPenalty
    }
    // foliage never turns blue, and dark greens never turn grey
    if (
      wanted[1] < -0.006 &&
      wanted[2] > 0.004 &&
      (paint[2] < -0.002 ||
        (wantedChroma > t.foliageChroma &&
          paintChroma < 0.012 &&
          paint[0] > 0.12 &&
          paint[0] < 0.45))
    ) {
      score += t.foliagePenalty
    }

    if (wantedChroma > paintChroma) {
      score += 1.5 * (wantedChroma - paintChroma) ** 2 // don't wash out
    } else if (wantedChroma < 0.012) {
      score += 5 * paintChroma * paintChroma // grey stays grey
    } else if (wantedChroma < 0.11 && wanted[1] > 0 && wanted[2] > 0) {
      score += softColors * (paintChroma - wantedChroma) ** 2 // skin without garish oranges
    }
    return score
  }
}

// the numbers the WebAssembly version of the matcher needs, in the order of `Match` in kernels.c
export function matchParameters({
  lightnessWeight,
  chromaWeight,
  softColors,
}: {
  lightnessWeight: number
  chromaWeight: number
  softColors: number
}) {
  const t = TUNING.match
  return Float64Array.of(
    lightnessWeight,
    chromaWeight,
    softColors,
    t.hueWeight,
    t.visibleChroma,
    t.warmVisibleChroma,
    t.greyChroma,
    t.greyingFactor,
    t.coldShadowPenalty,
    t.warmToGreenPenalty,
    t.oliveRedLimit,
    t.hueSwapPenalty,
    t.foliageChroma,
    t.foliagePenalty,
  )
}

// The same scores for every pair of a wanted colour and a paint, row by row, as 32-bit floats.
export function scoreTable(
  settings: { lightnessWeight: number; chromaWeight: number; softColors: number },
  wanted: Lab[],
  lab: Lab[],
) {
  const parameters = matchParameters(settings)
  const colors = Float64Array.from(wanted.flat())
  const paints = Float64Array.from(lab.flat())
  const paintChroma = Float64Array.from(lab, chroma)
  const scores = new Float32Array(wanted.length * lab.length)
  return withKernels(({ kernels, put, room, get }) => {
    const table = room(scores)
    kernels.match_table(
      put(parameters),
      put(colors),
      wanted.length,
      put(paints),
      put(paintChroma),
      lab.length,
      table,
    )
    return get(table, scores)
  })
}
