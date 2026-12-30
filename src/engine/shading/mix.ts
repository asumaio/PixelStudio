/**
 * "True colour mix" shading: every pixel gets the solid colour or the regular dot pattern of two
 * colours that looks closest to it from a distance.
 */

import { createColorMatcher } from '../color/matcher'
import { linearToSrgb, rgbToLab, srgbToLinear } from '../color/space'
import { TUNING } from '../tuning'
import type { EngineOptions, Indices, Lab, Pixels, Rgb, Shading } from '../types'

interface Paint {
  a: number
  b: number
  /** eighths of colour b: 0 is solid */
  level: number
  lab: Lab
  penalty: number
}

// solid colours, plus the mixes of two colours close enough not to look like noise
function listPaints(rgb: Rgb[], strength: number): Paint[] {
  const lab = rgb.map((c) => rgbToLab(...c))
  const linear = rgb.map((c) => c.map(srgbToLinear))
  const paints: Paint[] = lab.map((own, a) => ({ a, b: -1, level: 0, lab: own, penalty: 0 }))
  for (let a = 0; a < rgb.length; a++) {
    for (let b = a + 1; b < rgb.length; b++) {
      // a difference in hue shows much more than one in lightness
      const contrast =
        (lab[a][0] - lab[b][0]) ** 2 +
        TUNING.mix.hueContrast * ((lab[a][1] - lab[b][1]) ** 2 + (lab[a][2] - lab[b][2]) ** 2)
      if (contrast > TUNING.mix.maxContrast) continue
      // the lighter colour is the base, the darker one makes the dots
      const [base, dot] = lab[a][0] >= lab[b][0] ? [a, b] : [b, a]
      for (const level of [2, 4, 6]) {
        const share = level / 8
        const seen = [0, 1, 2].map((c) =>
          linearToSrgb(linear[base][c] * (1 - share) + linear[dot][c] * share),
        ) as Rgb
        const penalty =
          (TUNING.mix.contrastPenalty * contrast * share * (1 - share) +
            TUNING.mix.patternPenalty) /
          strength
        paints.push({ a: base, b: dot, level, lab: rgbToLab(...seen), penalty })
      }
    }
  }
  return paints
}

export function shadeWithMixes(
  source: Pixels,
  indices: Indices,
  protect: Uint8Array,
  rgb: Rgb[],
  options: EngineOptions,
): Shading {
  const count = indices.length
  const primary = new Int16Array(count).fill(-1)
  const secondary = new Int16Array(count).fill(-1)
  const level = new Uint8Array(count)
  const paints = listPaints(rgb, options.shadeStrength || 1)
  const match = createColorMatcher(options)
  const cache = new Map<number, Paint>()

  const closest = (wanted: Lab) => {
    let best = paints[0]
    let bestScore = Number.POSITIVE_INFINITY
    for (const paint of paints) {
      // lightness alone already rules most paints out
      const lightness = options.lightnessWeight * (wanted[0] - paint.lab[0]) ** 2
      if (lightness + paint.penalty >= bestScore) continue
      const score = match(wanted, paint.lab) + paint.penalty
      if (score < bestScore) {
        bestScore = score
        best = paint
      }
    }
    return best
  }

  for (let i = 0; i < count; i++) {
    if (indices[i] < 0) continue
    // outlines and strokes stay as they are
    if (protect[i]) {
      primary[i] = indices[i]
      continue
    }
    const r = source[i * 4]
    const g = source[i * 4 + 1]
    const b = source[i * 4 + 2]
    const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2)
    let paint = cache.get(key)
    if (!paint) {
      paint = closest(rgbToLab(r, g, b))
      cache.set(key, paint)
    }
    primary[i] = paint.a
    secondary[i] = paint.b
    level[i] = paint.level
  }
  return { primary, secondary, level }
}
