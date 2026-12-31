/** "Checkerboard": flat areas of one colour, checkerboard between them, and coloured outlines. */

import { rgbToLab } from '../color/space'
import { smoothGradients } from '../shading/analyse'
import { paintBands } from '../shading/tidy'
import { TUNING } from '../tuning'
import type { ConvertResult, EngineOptions, Lab, Pixels, Rgb } from '../types'
import { labOfRgb } from './colour'
import { separateInk } from './ink'

// the palette colour of an outline: a darker shade of the colour beside it
function outlineColours(palette: Rgb[]) {
  const labs = palette.map(labOfRgb)
  const known = new Map<number, number>()
  return (colour: number) => {
    let found = known.get(colour)
    if (found === undefined) {
      const [l, a, b] = labs[colour]
      const wanted: Lab = [l * 0.6, a * 1.05 + 0.012, b * 1.05 - 0.012]
      const cost = (p: Lab) =>
        1.2 * (p[0] - wanted[0]) ** 2 + 3 * ((p[1] - wanted[1]) ** 2 + (p[2] - wanted[2]) ** 2)
      found = 0
      for (let k = 1; k < labs.length; k++) if (cost(labs[k]) < cost(labs[found])) found = k
      known.set(colour, found)
    }
    return found
  }
}

export async function paintMosaic(
  pixels: Pixels,
  width: number,
  height: number,
  scale: number,
  palette: Rgb[],
  options: EngineOptions,
): Promise<ConvertResult> {
  const count = width * height
  const { ink, fill, source } = await separateInk(pixels, width, height, scale)

  const indices = new Int16Array(count).fill(-1)
  const primary = new Int16Array(count).fill(-1)
  const secondary = new Int16Array(count).fill(-1)
  const level = new Uint8Array(count)
  const blendColor = new Int16Array(count).fill(-1)
  const blendAmount = new Uint8Array(count)
  const result = {
    indices,
    source,
    width,
    height,
    shading: { primary, secondary, level },
    blendColor,
    blendAmount,
  }

  const opaque = new Uint8Array(count)
  const own = new Int16Array(count).fill(-1)
  for (let i = 0; i < count; i++) {
    if (source[i * 4 + 3] >= 128) opaque[i] = own[i] = 1
  }
  if (!own.includes(1)) return result

  // the colours are read from the picture with the lines taken out
  const lab = smoothGradients(fill, { width, height, count, indices: own }, TUNING.mix.smoothing)
  const { paints, ids, roomy } = paintBands(lab, opaque, opaque, palette, options, {
    width,
    height,
    ...TUNING.mosaic,
  })
  const outline = outlineColours(palette)

  for (let i = 0; i < count; i++) {
    if (!opaque[i]) continue
    const paint = paints[ids[i]]
    // strips too thin to read as a checkerboard stay solid
    const dotted = paint.level && roomy[i]
    const solid = paint.level
      ? nearestSolid(paint.a, paint.b, rgbToLab(fill[i * 4], fill[i * 4 + 1], fill[i * 4 + 2]))
      : paint.a
    if (ink[i]) {
      indices[i] = primary[i] = outline(solid)
      continue
    }
    indices[i] = solid
    primary[i] = dotted ? paint.a : solid
    if (!dotted) continue
    secondary[i] = paint.b
    level[i] = paint.level
    // for the other dithering patterns, which mix into the solid colour
    blendColor[i] = solid === paint.a ? paint.b : paint.a
    blendAmount[i] = 128
  }
  return result

  // the one of the two colours of a checkerboard that is closer to the picture
  function nearestSolid(a: number, b: number, wanted: number[]) {
    const gap = (k: number) => {
      const c = paints[k].lab
      return (c[0] - wanted[0]) ** 2 + (c[1] - wanted[1]) ** 2 + (c[2] - wanted[2]) ** 2
    }
    // the first paints are the solid colours, in palette order
    return gap(a) <= gap(b) ? a : b
  }
}
