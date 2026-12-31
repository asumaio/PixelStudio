/** Entry point of the engine. */

import { rgbToLab } from './color/space'
import { convertFaithful } from './faithful/convert'
import { convertFlatImage } from './flat/convert'
import { paintMosaic } from './mosaic/paint'
import { paintByZones } from './painter/paint'
import { filterImage } from './parallel/pool'
import { convertWithFilters } from './pipeline/filters'
import { paintRegions } from './regions/convert'
import { shadeWithPatterns } from './shading/shade'
import { tidyMixes } from './shading/tidy'
import type { ConvertResult, EngineOptions, Indices, Pixels, Rgb, Shading } from './types'

// Entry point of the engine. Runs in the Web Worker or, when that is not possible, in the page itself.
//
// request: { pixels, width, height, scale, palette, options }
//   pixels   RGBA of the image drawn at width*scale x height*scale
//   palette  [[r, g, b], ...] of the colours that may be used
//   options  the user settings plus a few values derived from the image (see job() in ../app/core/convert.js)
//
// result: { indices, source, width, height, shading, blendColor, blendAmount }
//   indices      palette index of every pixel, -1 = transparent
//   source       RGBA at the final size, before colours were chosen (used for dithering)
//   shading      { primary, secondary, level } dot patterns of "artist" shading, or null
//   blendColor   second colour that dithering may mix into each pixel (-1 none, -2 stroke)
//   blendAmount  how much of it, 0..255
export async function convertImage({
  pixels,
  width,
  height,
  scale,
  palette,
  options,
}: {
  pixels: Pixels
  width: number
  height: number
  scale: number
  palette: Rgb[]
  options: EngineOptions
}): Promise<ConvertResult> {
  if (options.mode === 'faithful') {
    return convertFaithful(pixels, width, height, palette)
  }
  if (options.mode === 'mosaic') {
    return paintMosaic(pixels, width, height, scale, palette, options.shadeStrength || 1)
  }
  if (options.paintZones) {
    return paintByZones(pixels, width, height, scale, palette, options)
  }
  if (options.isFlat) {
    return convertFlat(pixels, width, height, scale, palette, options)
  }
  if (options.cleanRegions) {
    return paintRegions(pixels, width, height, scale, palette, options)
  }
  const result = await convertWithFilters(pixels, width, height, scale, palette, options)
  if (options.shade && options.pattern === 'mix') tidyMixes(result, palette, options)
  return result
}

async function convertFlat(
  pixels: Pixels,
  width: number,
  height: number,
  scale: number,
  palette: Rgb[],
  options: EngineOptions,
) {
  const { indices, outlined } = convertFlatImage(pixels, width, height, scale, palette, options)
  const source =
    scale > 1
      ? await filterImage<Pixels>({ filter: 'downscale', data: pixels, width, height, scale })
      : pixels
  let shading: any = null
  if (options.shade) {
    const lab = palette.map((c) => rgbToLab(...c))
    shading = shadeWithPatterns(source, indices, null, lab, palette, options, width, height)
    if (outlined) keepEdgesSolid(shading, indices, width, height)
  }
  return { indices, source, width, height, shading }
}

// no dots on any pixel that touches another colour
function keepEdgesSolid(shading: Shading, indices: Indices, width: number, height: number) {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      let edge = false
      for (let dy = -1; dy <= 1 && !edge; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx
          const ny = y + dy
          const inside = nx >= 0 && ny >= 0 && nx < width && ny < height
          if (inside && indices[ny * width + nx] !== indices[i]) {
            edge = true
            break
          }
        }
      }
      if (edge) {
        shading.primary[i] = indices[i]
        shading.secondary[i] = -1
        shading.level[i] = 0
      }
    }
  }
}
