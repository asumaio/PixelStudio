/** Choosing the palette colour closest to a wanted colour, by one of several measures. */
import type { Rgb } from '../types'
import { deltaE76, deltaE94, deltaE2000, rgbToCieLab } from './cie'
import { redmeanDistance } from './redmean'
import { labDistance, rgbToLab } from './space'

/** `accurate` shortlists in OKLab and lets CIEDE2000 decide. */
export const MATCH_METHODS = [
  'accurate',
  'oklab',
  'ciede2000',
  'cie94',
  'cielab',
  'redmean',
  'weighted',
  'rgb',
] as const

// how many of the closest colours in OKLab CIEDE2000 chooses among
const SHORTLIST = 6

// distance from the wanted colour to each palette colour, by index
function distances(method: string, palette: Rgb[]) {
  if (method === 'oklab') {
    const labs = palette.map((c) => rgbToLab(...c))
    return (rgb: number[]) => {
      const wanted = rgbToLab(rgb[0], rgb[1], rgb[2])
      return (k: number) => labDistance(wanted, labs[k])
    }
  }
  if (method === 'redmean') {
    return (rgb: number[]) => (k: number) => redmeanDistance(rgb, palette[k])
  }
  if (method === 'rgb' || method === 'weighted') {
    const [r, g, b] = method === 'rgb' ? [1, 1, 1] : [0.299, 0.587, 0.114]
    return (rgb: number[]) => (k: number) =>
      r * (rgb[0] - palette[k][0]) ** 2 +
      g * (rgb[1] - palette[k][1]) ** 2 +
      b * (rgb[2] - palette[k][2]) ** 2
  }
  const difference = method === 'cielab' ? deltaE76 : method === 'cie94' ? deltaE94 : deltaE2000
  const labs = palette.map((c) => rgbToCieLab(...c))
  return (rgb: number[]) => {
    const wanted = rgbToCieLab(rgb[0], rgb[1], rgb[2])
    return (k: number) => difference(wanted, labs[k])
  }
}

/**
 * Returns `pick(rgb)`: the index in `palette` of the colour closest to `rgb`.
 * Values are rounded to whole levels, and every answer is remembered.
 */
export function createPicker(palette: Rgb[], method = 'accurate', candidates?: number[]) {
  const all = candidates ?? palette.map((_, i) => i)
  const accurate = !MATCH_METHODS.includes(method as never) || method === 'accurate'
  const first = distances(accurate ? 'oklab' : method, palette)
  const second = accurate ? distances('ciede2000', palette) : null
  const known = new Map<number, number>()

  const closest = (ids: number[], distance: (k: number) => number) => {
    let best = ids[0]
    let bestDistance = Number.POSITIVE_INFINITY
    for (const k of ids) {
      const d = distance(k)
      if (d < bestDistance) {
        bestDistance = d
        best = k
      }
    }
    return best
  }

  return (rgb: ArrayLike<number>) => {
    const r = Math.round(rgb[0])
    const g = Math.round(rgb[1])
    const b = Math.round(rgb[2])
    const key = (r << 16) | (g << 8) | b
    let best = known.get(key)
    if (best !== undefined) return best
    const distance = first([r, g, b])
    if (second) {
      const scored = all.map((k) => [distance(k), k]).sort((p, q) => p[0] - q[0])
      // a colour the palette has is used as it is
      if (scored[0][0] === 0) best = scored[0][1]
      else
        best = closest(
          scored.slice(0, SHORTLIST).map((s) => s[1]),
          second([r, g, b]),
        )
    } else best = closest(all, distance)
    known.set(key, best)
    return best
  }
}
