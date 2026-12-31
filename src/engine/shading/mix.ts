/**
 * "True colour mix" shading: every pixel gets the solid colour or the regular dot pattern of two
 * colours that looks closest to it from a distance.
 */

import { createPerceptualMatcher } from '../color/perceptual'
import { chroma, linearToSrgb, rgbToLab, srgbToLinear } from '../color/space'
import { TUNING } from '../tuning'
import type { ColorMatch, EngineOptions, Indices, Lab, Pixels, Rgb, Shading } from '../types'

export interface Paint {
  a: number
  b: number
  /** eighths of colour b: 0 is solid, 4 a checkerboard */
  level: number
  lab: Lab
  penalty: number
}

// an artist only checkers colours of one ramp: related hues, never a vivid colour in pale grey
function sameRamp(p: Lab, q: Lab) {
  const cp = chroma(p)
  const cq = chroma(q)
  if (Math.min(cp, cq) > TUNING.mix.tintedChroma) {
    return (p[1] * q[1] + p[2] * q[2]) / (cp * cq) >= TUNING.mix.minHueCosine
  }
  // white with pale yellow makes the creams the palette lacks
  if (Math.min(p[0], q[0]) > 0.9) return true
  // dark ramps may run into grey (a night sky fading from blue to charcoal), but brown never
  // does: beside a grey it shows as rust spots
  const dim = Math.max(p[0], q[0]) < TUNING.mix.dimLightness
  const warm = (cp > cq ? p : q)[2] > 0
  if (Math.min(cp, cq) < 0.012 && warm && Math.max(cp, cq) > 0.035) return false
  return dim || Math.min(cp, cq) >= 0.02 || Math.max(cp, cq) <= TUNING.mix.greyPartnerChroma
}

// white or pale grey dotted into pink or peach reads as polka dots on a face, not as a highlight
// (white with pale yellow stays: it is how cream is made)
function isPolkaDot(p: Lab, q: Lab) {
  const [light, shade] = p[0] >= q[0] ? [p, q] : [q, p]
  return light[0] > 0.8 && chroma(light) < 0.012 && shade[1] > 0.02
}

// solid colours, plus the mixes of two colours close enough not to look like noise
export function listPaints(rgb: Rgb[], strength: number): Paint[] {
  const lab = rgb.map((c) => rgbToLab(...c))
  const linear = rgb.map((c) => c.map(srgbToLinear))
  const paints: Paint[] = lab.map((own, a) => ({ a, b: -1, level: 0, lab: own, penalty: 0 }))
  for (let a = 0; a < rgb.length; a++) {
    for (let b = a + 1; b < rgb.length; b++) {
      // a difference in hue shows much more than one in lightness
      const contrast =
        (lab[a][0] - lab[b][0]) ** 2 +
        TUNING.mix.hueContrast * ((lab[a][1] - lab[b][1]) ** 2 + (lab[a][2] - lab[b][2]) ** 2)
      // two mid greys may be further apart: their checkerboard shades a sky or a studio backdrop
      const greys =
        Math.max(chroma(lab[a]), chroma(lab[b])) < 0.012 && Math.min(lab[a][0], lab[b][0]) > 0.2
      const limit = greys ? TUNING.mix.maxGreyContrast : TUNING.mix.maxContrast
      if (contrast > limit || !sameRamp(lab[a], lab[b])) continue
      if (isPolkaDot(lab[a], lab[b])) continue
      // the lighter colour is the base, the darker one makes the dots
      const [base, dot] = lab[a][0] >= lab[b][0] ? [a, b] : [b, a]
      // only the half and half checkerboard: sparser dots read as noise, not as a colour
      const seen = [0, 1, 2].map((c) => linearToSrgb((linear[base][c] + linear[dot][c]) / 2)) as Rgb
      const penalty =
        (TUNING.mix.contrastPenalty * contrast * 0.25 +
          TUNING.mix.patternPenalty *
            (lab[base][0] < TUNING.mix.darkLightness ? TUNING.mix.darkPatternFactor : 1)) /
        strength
      paints.push({ a: base, b: dot, level: 4, lab: rgbToLab(...seen), penalty })
    }
  }
  return paints
}

export function closestPaint(
  paints: Paint[],
  wanted: Lab,
  match: ColorMatch,
  lightnessWeight: number,
) {
  let best = paints[0]
  let bestScore = Number.POSITIVE_INFINITY
  for (const paint of paints) {
    // lightness alone already rules most paints out
    const lightness = lightnessWeight * (wanted[0] - paint.lab[0]) ** 2
    if (lightness + paint.penalty >= bestScore) continue
    const score = match(wanted, paint.lab) + paint.penalty
    if (score < bestScore) {
      bestScore = score
      best = paint
    }
  }
  return best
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
  const match = createPerceptualMatcher(options)
  const cache = new Map<number, Paint>()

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
      paint = closestPaint(paints, rgbToLab(r, g, b), match, options.lightnessWeight)
      cache.set(key, paint)
    }
    primary[i] = paint.a
    secondary[i] = paint.b
    level[i] = paint.level
  }
  return { primary, secondary, level }
}
