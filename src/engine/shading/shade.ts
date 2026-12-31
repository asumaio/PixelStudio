/** "Artist" shading: solid colours or regular mixes of two close colours. */

import { createColorMatcher } from '../color/matcher'
import type { EngineOptions, Indices, Lab, Rgb } from '../types'
import { findGradientPixels, findHardPixels, smoothGradients } from './analyse'
import { cleanBandEdges, mergeSmallBands } from './bands'
import { buildPaints, createPaintScorer, groupImageColors, selectPaints } from './palette'
import { absorbEdgeLeftovers, findPatternAreas, keepSkinWarm, unifyPockets } from './patterns'

// Returns { primary, secondary, level } for every pixel; -1 in primary = leave the pixel as it is.
export function shadeWithPatterns(
  source: any,
  indices: Indices,
  protect: Uint8Array,
  lab: Lab[],
  rgb: Rgb[],
  options: EngineOptions,
  width: number,
  height: number,
  createMatcher = createColorMatcher,
) {
  const count = width * height
  const image = { width, height, count, indices, protect }
  const pixels = smoothGradients(source, image)
  const match = createMatcher(options)
  const hard = findHardPixels(pixels, image)
  const inGradient = findGradientPixels(pixels, hard, image)

  const paints = buildPaints(lab, rgb, options)
  const { groups, groupOf } = groupImageColors(pixels, hard, inGradient)
  const score = createPaintScorer(lab, match)
  const palette = selectPaints(paints, groups, count, score, options)

  // every paint recipe in use gets an id
  const used = []
  const idByRecipe = new Map()
  const register = (paint: any) => {
    const key = paint.recipe.join()
    let id = idByRecipe.get(key)
    if (id === undefined) {
      idByRecipe.set(key, (id = used.length))
      used.push(paint)
    }
    return id
  }
  const paintOfGroup = groups.map((group) => {
    let best = palette[0]
    let bestScore = 9
    for (const paint of palette) {
      const s = score(group, paint)
      if (s < bestScore) {
        bestScore = s
        best = paint
      }
    }
    return best ? register(best) : -1
  })

  let ids: any = Int32Array.from(groupOf, (g) => (g < 0 ? -1 : paintOfGroup[g]))
  ids = cleanBandEdges(ids, used, image)
  mergeSmallBands(ids, used, pixels, inGradient, image)
  const dotted = findPatternAreas(ids, used, image)
  absorbEdgeLeftovers(ids, used, dotted, pixels, lab, match, image)
  unifyPockets(ids, used, dotted, lab.length, image)

  const primary = new Int16Array(count).fill(-1)
  const secondary = new Int16Array(count).fill(-1)
  const level = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    if (ids[i] < 0) continue
    const [a, b, mix] = used[ids[i]].recipe
    if (!mix) {
      primary[i] = a
    } else if (dotted[i]) {
      primary[i] = a
      secondary[i] = b
      level[i] = mix
    } // otherwise the pixel stays as in the clean conversion
  }
  keepSkinWarm(primary, level, pixels, lab, match, image)
  return { primary, secondary, level }
}
