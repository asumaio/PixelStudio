/** Rules about which colours may be mixed or replaced. */

import { chroma } from '../color/space'
import { TUNING } from '../tuning'
import type { Lab } from '../types'

// "Artist" shading: each zone gets a solid colour or a regular mix of two close colours.
// A "paint" is a recipe [a, b, level]: solid colour a when b is -1,
// otherwise level/8 of colour b (the darker one) mixed into colour a.
// how different two colours are when placed side by side
export const contrastBetween = (a: Lab, b: Lab) =>
  (a[0] - b[0]) ** 2 + 3 * ((a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2)

// warm highlights (skin, wood) never take a grey that would darken them
export const isWarmHighlight = (c: Lab) =>
  c[0] > 0.72 && c[1] > 0.003 && c[2] > 0.008 && chroma(c) > 0.016

export const warmPenalty = (c: Lab) => (isWarmHighlight(c) ? TUNING.shading.greyOnWarmPenalty : 0)

export const isGrey = (c: Lab) => chroma(c) < 0.012 && c[0] < 0.97

// extra cost of a pattern on a dark colour; flat black with grey dots shimmers too much
export function darkPenalty(color: Lab, patternWeight: number) {
  const t = TUNING.shading
  return (
    t.darkPatternPenalty *
    (patternWeight < 1 ? t.darkGradientFactor : 1) *
    Math.max(0, 1 - color[0] / 0.3) *
    Math.max(0, 1 - t.darkColorFactor * Math.max(0, chroma(color) - 0.015))
  )
}
