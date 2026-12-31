/**
 * "Clean regions", for photos: melt the texture away while keeping the edges, then choose the
 * paints of the whole picture at once, so that areas come out even, their borders smooth and the
 * details where they are.
 */

import { createColorMatcher } from '../color/matcher'
import { chroma, rgbToLab } from '../color/space'
import { mergeSmallIslands } from '../image/cleanup'
import { sharpen } from '../image/sharpen'
import { dotTransitions, plainShading } from '../painter/finish'
import { filterImage } from '../parallel/pool'
import { chooseColors } from '../pipeline/choose-colors'
import { enhanceOutlines } from '../pipeline/lines'
import { drawThinLines, findThinLines } from '../pipeline/thin-lines'
import { flattenBackground } from '../tone/background'
import { enhanceDeepShadows } from '../tone/deep-shadows'
import { liftShadows } from '../tone/shadows'
import { TUNING } from '../tuning'
import type { EngineOptions, Lab, Pixels, Rgb } from '../types'
import { abstractImage } from './abstract'
import { solveEnergy } from './energy'

export async function paintRegions(
  pixels: Pixels,
  width: number,
  height: number,
  scale: number,
  palette: Rgb[],
  options: EngineOptions,
) {
  const t = TUNING.regions
  const count = width * height
  if (options.flatBackground) flattenBackground(pixels, width * scale, height * scale)
  enhanceDeepShadows(pixels, width * scale, height * scale)
  if (options.openShadows) {
    liftShadows(pixels, width * scale, height * scale, options.openShadows / 10)
  }
  const data =
    scale > 1
      ? await filterImage<Pixels>({ filter: 'downscale', data: pixels, width, height, scale })
      : pixels

  const reach = t.smoothingReach[Math.min(options.smoothing, t.smoothingReach.length - 1)]
  const flat = abstractImage(data, width, height, t.sigmaSpace, reach)

  const lab = palette.map((c) => rgbToLab(...c))
  // "balanced" leans a little more on lightness here; another choice of the person is kept
  const balanced = options.colorMatching === 'balanced'
  const match = createColorMatcher({
    lightnessWeight: balanced ? t.lightnessWeight : options.lightnessWeight,
    chromaWeight: balanced ? t.chromaWeight : options.chromaWeight,
    softColors: options.softColors,
  })
  // a black and white picture is painted with greys only: a brown or blue pixel in it reads as dirt
  let usable = lab.map((_, k) => k)
  if (looksNeutral(data)) {
    const greys = usable.filter((k) => chroma(lab[k]) < TUNING.match.greyChroma)
    if (greys.length > 1) usable = greys
  }
  const paints = usable.map((k) => lab[k])
  const chosen = chooseColors(flat, count, paints, match).chosen.map((k) => usable[k])

  // price of every paint for every colour of the picture (6 bits per channel)
  const rows = new Map<number, number>()
  const costs: Float32Array[] = []
  const colourOfPixel = new Int32Array(count).fill(-1)
  // the picture whose steps between neighbours the paints should copy
  const crisp = sharpen(data, width, height, options.detail * t.sharpenPerDetail)
  const image = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    if (data[i * 4 + 3] < 128) continue
    const r = flat[i * 4]
    const g = flat[i * 4 + 1]
    const b = flat[i * 4 + 2]
    const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2)
    let row = rows.get(key)
    if (row === undefined) {
      const wanted = liftDark(rgbToLab(r, g, b))
      row = costs.length
      const excess = (paint: Lab) => Math.max(0, chroma(paint) - chroma(wanted))
      costs.push(
        Float32Array.from(
          lab,
          (paint) => match(wanted, paint) + t.colourExcess * excess(paint) ** 2,
        ),
      )
      rows.set(key, row)
    }
    colourOfPixel[i] = row
    image.set(rgbToLab(crisp[i * 4], crisp[i * 4 + 1], crisp[i * 4 + 2]), i * 3)
  }

  let indices = solveEnergy(image, colourOfPixel, costs, lab, chosen, width, height, {
    gradient: t.gradient,
    boundary: t.boundary + t.boundaryPerEven * options.evenAreas,
    edge: t.edge,
  })
  const islands = t.islandLevel[Math.min(options.cleanStray, t.islandLevel.length - 1)]
  if (islands) indices = mergeSmallIslands(indices, lab, width, height, islands)

  const protect = new Uint8Array(count)
  if (options.outlines) {
    indices = enhanceOutlines(indices, protect, chosen, lab, width, options.outlines)
  }
  if (options.fineLines) {
    const lines = findThinLines(data, width, height)
    indices = drawThinLines(indices, lines, data, protect, chosen, lab, match, width)
  }

  // shading: solid areas, with a checkerboard line where two tones of a gradient meet
  let shading = null
  if (options.shade) {
    shading = plainShading(indices)
    dotTransitions(shading, indices, lab, width, height)
  }
  return { indices, source: flat, width, height, shading }
}

// few paints are dark: without this, dim areas all fall to black. Black itself stays black.
function liftDark(colour: Lab) {
  const { darkLift, darkBelow, blackBelow } = TUNING.regions
  const fade = Math.min(1, Math.max(0, colour[0] - blackBelow) / 0.2)
  colour[0] += darkLift * Math.max(0, darkBelow - colour[0]) * fade
  return colour
}

// almost no pixel has a colour (a sepia tint is a colour)
function looksNeutral(data: Pixels) {
  let seen = 0
  let grey = 0
  for (let p = 0; p < data.length; p += 4) {
    if (data[p + 3] < 128) continue
    seen++
    const high = Math.max(data[p], data[p + 1], data[p + 2])
    if (high - Math.min(data[p], data[p + 1], data[p + 2]) <= 12) grey++
  }
  return grey > seen * 0.98
}
