/** Colour helpers for dithering. */
import { createPicker } from '../../engine/color/pick'
import { redmeanDistance } from '../../engine/color/redmean'
import { state } from '../state'

export function closestPaletteColor(rgb: number[], candidates: number[], skip = -1) {
  let best = candidates[0]
  let bestDistance = 1e18
  for (const k of candidates) {
    if (k === skip) continue
    const distance = redmeanDistance(rgb, state.paletteRgb[k])
    if (distance < bestDistance) {
      bestDistance = distance
      best = k
    }
  }
  return best
}

// `pick(rgb)` over the paints in `candidates`, by the measure "Reduce only" was asked to use
export const paintPicker = (candidates: number[], method: string) =>
  createPicker(state.paletteRgb, method, candidates)

// OKLab without the lightness correction the engine applies
export function plainOklab(rgb: number[]) {
  const [r, g, b] = rgb.map((v: number) =>
    (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  )
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0514 * b)
  const m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b)
  const s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b)
  return [
    0.2105 * l + 0.7936 * m - 0.0041 * s,
    1.978 * l - 2.4286 * m + 0.4506 * s,
    0.0259 * l + 0.7828 * m - 0.8087 * s,
  ]
}
