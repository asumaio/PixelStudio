/**
 * Pattern dithering over the whole palette (Joel Yliluoma's "positional dithering"): for each
 * wanted colour it plans sixteen paints whose mix comes closest, and lays them out on a Bayer tile.
 * Unlike the two-colour patterns it can reach colours that need three or four paints.
 */
import { labDistance, linearToSrgb, rgbToLab, srgbToLinear } from '../../engine/color/space'
import type { Rgb } from '../../engine/types'
import { ditherThreshold } from './patterns'

const SIZE = 16

// Returns paintAt(rgb, x, y): the palette index to use there. A low `strength` keeps the paints of a
// mix close together, so there are fewer visible dots.
export function createMixer(palette: Rgb[], candidates: number[], strength: number) {
  const labs = palette.map((c) => rgbToLab(...c))
  const linear = palette.map((c) => c.map(srgbToLinear))
  const spread = 0.1 * (100 / strength) ** 2
  const plans = new Map<number, number[]>()

  const plan = (r: number, g: number, b: number) => {
    const wanted = rgbToLab(r, g, b)
    const apart = candidates.map((k) => spread * labDistance(labs[k], wanted))
    const sum = [0, 0, 0]
    const chosen: number[] = []
    for (let n = 1; n <= SIZE; n++) {
      let best = candidates[0]
      let bestScore = Number.POSITIVE_INFINITY
      for (let j = 0; j < candidates.length; j++) {
        const paint = linear[candidates[j]]
        const mixed = rgbToLab(
          linearToSrgb((sum[0] + paint[0]) / n),
          linearToSrgb((sum[1] + paint[1]) / n),
          linearToSrgb((sum[2] + paint[2]) / n),
        )
        const score = labDistance(mixed, wanted) + apart[j]
        if (score < bestScore) {
          bestScore = score
          best = candidates[j]
        }
      }
      for (let c = 0; c < 3; c++) sum[c] += linear[best][c]
      chosen.push(best)
    }
    // dark to light, so that neighbouring cells of the tile alternate evenly
    return chosen.sort((p, q) => labs[p][0] - labs[q][0])
  }

  return (rgb: ArrayLike<number>, x: number, y: number) => {
    // 5 bits per channel are enough for a plan, and keep large images quick
    const [r, g, b] = [rgb[0], rgb[1], rgb[2]].map((v) => (v & 0xf8) | (v >> 5))
    const key = (r << 16) | (g << 8) | b
    let found = plans.get(key)
    if (!found) {
      found = plan(r, g, b)
      plans.set(key, found)
    }
    return found[Math.floor(ditherThreshold('bayer4', x, y) * SIZE)]
  }
}
