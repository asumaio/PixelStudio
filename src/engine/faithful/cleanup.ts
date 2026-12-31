/** Removing the stray pixels a straight colour match leaves behind, without losing detail. */
import { deltaE2000, rgbToCieLab } from '../color/cie'
import type { Indices, Pixels, Rgb } from '../types'

// how much worse (in CIEDE2000) a paint may be, per level, when all eight neighbours use it
const TOLERANCE = 2.5

/**
 * Moves a pixel to a neighbour's paint when that paint is nearly as close to the image.
 * A detail that really differs (an eye highlight, a thin line) is far from its neighbours' paints
 * and stays. Pixels the palette matches exactly are never touched.
 */
export function cleanStray(
  indices: Indices,
  source: Pixels,
  width: number,
  height: number,
  palette: Rgb[],
  level: number,
) {
  if (level <= 0) return indices
  const paints = palette.map((c) => rgbToCieLab(...c))
  // every decision looks at the unchanged picture, so the order of the pixels doesn't matter
  const result = indices.slice()
  const around: number[] = []
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const own = indices[i]
      if (own < 0) continue
      around.length = 0
      let same = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const u = x + dx
          const v = y + dy
          if ((!dx && !dy) || u < 0 || v < 0 || u >= width || v >= height) continue
          const paint = indices[v * width + u]
          if (paint < 0) continue
          around.push(paint)
          if (paint === own) same++
        }
      }
      // part of an area or of a line already
      if (same >= 3 || !around.length) continue
      const p = i * 4
      const rgb = palette[own]
      if (rgb[0] === source[p] && rgb[1] === source[p + 1] && rgb[2] === source[p + 2]) continue
      const wanted = rgbToCieLab(source[p], source[p + 1], source[p + 2])
      const bonus = (count: number) => (TOLERANCE * level * count) / around.length
      let best = own
      let bestCost = deltaE2000(wanted, paints[own]) - bonus(same)
      for (const paint of new Set(around)) {
        if (paint === own) continue
        const count = around.filter((v) => v === paint).length
        const cost = deltaE2000(wanted, paints[paint]) - bonus(count)
        if (cost < bestCost) {
          best = paint
          bestCost = cost
        }
      }
      result[i] = best
    }
  }
  return result
}
