/** Conversion of flags and logos: a few flat colours, no filters. */

import { createColorMatcher } from '../color/matcher'
import { rgbToLab } from '../color/space'
import { findThinStrokes } from '../lines/thin-strokes'
import type { EngineOptions, Pixels, Rgb } from '../types'
import { drawStrokes } from './outlines'
import { pickBlockColors, separateLookalikes } from './paints'
import { findMainColors, labelPixels, nearestPaint } from './sample'
import { fillUnderStrokes, snapBlendedPixels } from './smooth'
import { findSpecks } from './specks'

export function convertFlatImage(
  data: Pixels,
  width: number,
  height: number,
  scale: number,
  rgb: Rgb[],
  options: EngineOptions,
) {
  const bigWidth = width * scale
  const bigHeight = height * scale
  const { colors, total } = findMainColors(data, bigWidth)
  const { labels, pure, labOfPixel } = labelPixels(data, bigWidth * bigHeight, colors)
  const strokes = findThinStrokes(
    data,
    bigWidth,
    bigHeight,
    scale,
    options.upscale,
    colors.map((c) => c.rgb).filter((c) => Math.max(...c) > 60),
  )
  const image = {
    data,
    width,
    height,
    scale,
    bigWidth,
    bigHeight,
    colors,
    total,
    labels,
    pure,
    labOfPixel,
  }
  const underStrokes = strokes && fillUnderStrokes(image, strokes, options.upscale)
  snapBlendedPixels(image, underStrokes)
  const specks = findSpecks(image, underStrokes)

  const lab = rgb.map((c) => rgbToLab(...c))
  const match = createColorMatcher(options)
  const paints = colors.map((color) => nearestPaint(color.lab, lab, match))
  separateLookalikes(image, lab, match, paints)

  const indices = pickBlockColors(image, paints, specks, lab, match)
  if (strokes) drawStrokes(image, indices, strokes, lab, match, options.sizeRatio)
  return { indices, outlined: !!strokes }
}
