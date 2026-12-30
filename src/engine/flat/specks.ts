/** Rescue of tiny dots that smoothing would erase. */

import { labDistance } from '../color/space'
import { TUNING } from '../tuning'
import type { Lab } from '../types'

// Specks of a rare colour (the dots on the shields of a coat of arms) get erased by smoothing:
// each isolated peak of lightness is worth one final pixel. Returns Map(final pixel -> colour).
export function findSpecks(image, underStrokes) {
  const { width, scale, bigWidth, bigHeight, colors, total, labels, pure, labOfPixel } = image
  const { speckBoost, speckRadius, speckContrast } = TUNING.flat
  const specks = new Map()
  const radius = Math.max(2, Math.round(scale * speckRadius))
  const commonColors = colors
    .map((_c: number, k: number) => k)
    .filter((k: number) => colors[k].n > total * 0.002)
  const around = [radius, -radius, radius * bigWidth, -radius * bigWidth]

  // is pixel i the most extreme one (towards `sign`) within the radius?
  const isPeak = (i: number, lab: Lab, sign: number) => {
    for (let j = -radius; j <= radius; j++) {
      for (let q = -radius; q <= radius; q++) {
        const u = i + j * bigWidth + q
        if (labels[u] < 0 || u === i) continue
        const difference = (labOfPixel(u)[0] - lab[0]) * sign
        if (difference > 1e-6 || (difference > -1e-6 && u < i)) return false
      }
    }
    return true
  }

  for (let y = radius; y < bigHeight - radius; y++) {
    for (let x = radius; x < bigWidth - radius; x++) {
      const i = y * bigWidth + x
      const own = labels[i]
      if (
        own < 0 ||
        pure[i] >= 0 ||
        underStrokes?.[i] ||
        around.some((offset) => labels[i + offset] !== own)
      ) {
        continue
      }
      const lab = labOfPixel(i)
      const base = colors[own].lab
      const difference = lab[0] - base[0]
      if (Math.abs(difference) < speckContrast) continue
      const sign = Math.sign(difference)
      if (!isPeak(i, lab, sign)) continue
      const tooFlat = around.some(
        (offset) => (lab[0] - labOfPixel(i + offset)[0]) * sign < speckContrast * 0.4,
      )
      if (tooFlat) continue

      // exaggerate the difference and pick the main colour closest to that
      const wanted = lab.map((v: number, c: number) => v + speckBoost * (v - base[c]))
      let best = own
      let bestDistance = 1e9
      for (const k of commonColors) {
        const distance = labDistance(wanted, colors[k].lab)
        if (distance < bestDistance) {
          bestDistance = distance
          best = k
        }
      }
      if (best !== own) specks.set(((y / scale) | 0) * width + ((x / scale) | 0), best)
    }
  }
  return specks
}
