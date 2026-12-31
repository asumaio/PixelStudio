/** Scoring how well a paint replaces a wanted colour, for photos (painter/ and flat/ use matcher.ts). */

import { TUNING } from '../tuning'
import type { Lab } from '../types'
import { chroma } from './space'

// Returns score(wanted, paint): how bad it is to use `paint` where the image has `wanted`.
// Lower is better. It is the OKLab distance split into lightness, chroma and hue, so that each
// can be weighted on its own. Unlike matcher.ts it has no rules for particular colours (skin,
// sky, foliage): on photos they made the score jump between neighbouring colours, which showed
// as blotches and speckles.
export function createPerceptualMatcher({
  lightnessWeight,
  chromaWeight,
  softColors,
}: {
  lightnessWeight: number
  chromaWeight: number
  softColors: number
}) {
  const t = TUNING.perceptual
  // the weights of the settings are relative to "balanced" (0.7, 2)
  const lightness = (t.lightnessWeight * lightnessWeight) / 0.7
  const hue = (t.hueWeight * chromaWeight) / 2
  const gain = t.gainWeight * (1 + softColors)
  return (wanted: Lab, paint: Lab) => {
    const wantedChroma = chroma(wanted)
    const change = chroma(paint) - wantedChroma
    const abDistance = (wanted[1] - paint[1]) ** 2 + (wanted[2] - paint[2]) ** 2
    const hueDistance = Math.max(0, abDistance - change * change)
    // in the shadows a paint of another hue glows: brown must not turn crimson
    const dim = Math.max(0, Math.min(1, (t.shadowLightness - wanted[0]) / t.shadowRange))
    const score =
      lightness * (wanted[0] - paint[0]) ** 2 +
      abDistance +
      hue * (1 + t.shadowHue * dim) * hueDistance +
      // wood, hair and skin in shadow are brown: a burgundy paint stands out on them
      (wanted[2] > 0.4 * wanted[1] && wanted[1] > 0.004
        ? t.burgundyWeight * dim * Math.max(0, 0.6 * paint[1] - paint[2]) ** 2
        : 0)
    if (change < 0) {
      // a visible colour should not turn grey; how much a grey loses does not matter
      return score + t.lossWeight * change * change * Math.min(1, wantedChroma / t.visibleChroma)
    }
    // greys, pastels and skin must not come out more colourful; vivid colours may
    const calm = Math.max(0, Math.min(1, (t.vividChroma - wantedChroma) / t.vividRange))
    const neutral = Math.max(0, Math.min(1, (t.tintedChroma - wantedChroma) / t.neutralRange))
    return score + (gain * calm + t.neutralWeight * neutral) * change * change
  }
}
