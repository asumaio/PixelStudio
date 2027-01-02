/**
 * The second colour of each pixel, for conversions that do not come with one: the colour that,
 * mixed with the solid colour, gets closest to the original. Only colours already in the art are
 * used.
 */
import { rgbToLab } from '../../engine/color/space'
import { findBlendColors } from '../../engine/pipeline/blend'
import type { Indices } from '../../engine/types'
import { state } from '../state'
import type { Conversion } from '../types'

const cache = new WeakMap<object, ReturnType<typeof findBlendColors>>()

export function secondColors(solid: Indices, info: Conversion) {
  let found = cache.get(solid)
  if (!found) {
    const lab = state.paletteRgb.map(([r, g, b]) => rgbToLab(r, g, b))
    const used = [...new Set(solid)].filter((color) => color >= 0)
    found = findBlendColors(solid, null, info.source, lab, used)
    cache.set(solid, found)
  }
  return found
}
