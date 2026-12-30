/** "Paint by zones": the way a person would do it. */

import { createColorMatcher } from '../color/matcher'
import { rgbToLab } from '../color/space'
import { filterImage } from '../parallel/pool'
import { shadeWithMixes } from '../shading/mix'
import { shadeWithPatterns } from '../shading/shade'
import type { EngineOptions, Indices, Lab, Pixels, Rgb, Shading } from '../types'
import { dotTransitions, plainShading, restorePixelGrid } from './finish'
import { choosePaints } from './paints'
import { sharpenTransitions } from './smooth'
import { absorbSmallZones, assignZones, findZoneColors, tidyZoneEdges } from './zones'

export async function paintByZones(
  data: Pixels,
  width: number,
  height: number,
  scale: number,
  rgb: Rgb[],
  options: EngineOptions,
) {
  const count = width * height
  const lab = rgb.map((c) => rgbToLab(...c))
  const match = createColorMatcher(options)
  const { isPixelArt } = options
  const source =
    scale > 1
      ? await filterImage<Pixels>({ filter: 'downscale', data, width, height, scale })
      : data

  let pixels: Float32Array = new Float32Array(count * 3)
  const opaque = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    if (source[i * 4 + 3] >= 128) {
      opaque[i] = 1
      pixels.set(rgbToLab(source[i * 4], source[i * 4 + 1], source[i * 4 + 2]), i * 3)
    }
  }
  // pixel art is already clean: don't touch its colours
  if (!isPixelArt) {
    const image = { width, height, opaque }
    pixels = sharpenTransitions(pixels, image, scale > 1 ? 1 : 2)
    const passes = options.smoothing ? 1 + 2 * options.smoothing : 0
    for (let pass = 0; pass < passes; pass++) {
      pixels = await filterImage({ filter: 'smooth', data: pixels, opaque, width, height })
    }
  }

  const zoneColors = findZoneColors(pixels, opaque, count, options)
  const zones = assignZones(pixels, opaque, zoneColors)
  const sizeFactor = Math.max(1, count / 6e4)
  const minZone = 5 * options.cleanStray
  if (!isPixelArt) {
    tidyZoneEdges(zones, pixels, zoneColors, width, height, 0.0006 * options.evenAreas)
    absorbSmallZones(
      zones,
      zoneColors,
      width,
      height,
      Math.round(minZone * sizeFactor),
      0.05 * Math.sqrt(sizeFactor),
    )
  }

  const paints = choosePaints(zones, zoneColors, lab, match, width, height, isPixelArt)
  const indices = new Int16Array(count).fill(-1)
  for (let i = 0; i < count; i++) if (zones[i] >= 0) indices[i] = paints[zones[i]]
  if (!isPixelArt) {
    absorbSmallZones(
      indices,
      lab,
      width,
      height,
      Math.round(minZone * 0.6 * sizeFactor),
      0.05 * Math.sqrt(sizeFactor),
    )
  }

  if (options.outputSize) {
    return restorePixelGrid(indices, source, width, height, options)
  }
  let shading = null
  if (options.shade) {
    shading = plainShading(indices)
    if (!isPixelArt) {
      addShadingDots(shading, source, indices, lab, rgb, options, width, height)
      dotTransitions(shading, indices, lab, width, height)
    }
  }
  return { indices, source, width, height, shading }
}

// Artist shading on top of the zones: dots where the picture is between the zone's colour and
// another one. Mixes without the zone's colour are left out, so that flat areas stay clean.
function addShadingDots(
  shading: Shading,
  source: Pixels,
  indices: Indices,
  lab: Lab[],
  rgb: Rgb[],
  options: EngineOptions,
  width: number,
  height: number,
) {
  const full =
    options.pattern === 'mix'
      ? shadeWithMixes(source, indices, new Uint8Array(indices.length), rgb, options)
      : shadeWithPatterns(source, indices, null, lab, rgb, options, width, height)
  for (let i = 0; i < indices.length; i++) {
    const own = indices[i]
    const mixesOwn = full.primary[i] === own || full.secondary[i] === own
    if (own < 0 || !full.level[i] || !mixesOwn || looksLikeSkin(lab[own])) continue
    shading.primary[i] = full.primary[i]
    shading.secondary[i] = full.secondary[i]
    shading.level[i] = full.level[i]
  }
}

// light warm colours: dots on a face look like a rash
function looksLikeSkin([lightness, a, b]: Lab) {
  const chroma = Math.hypot(a, b)
  const hue = (Math.atan2(b, a) * 180) / Math.PI
  return lightness > 0.72 && chroma > 0.02 && chroma < 0.13 && hue > 20 && hue < 85
}
