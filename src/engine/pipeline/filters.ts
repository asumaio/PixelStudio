/** General path for photos and drawings. */

import { denoiseWanted } from '../color/denoise-wanted'
import { createPerceptualMatcher } from '../color/perceptual'
import { rgbToLab } from '../color/space'
import { refineDetail } from '../detail/refine'
import { boostDimTexture } from '../image/clarity'
import { mergeSmallIslands, removeBlendedPixels } from '../image/cleanup'
import { mergeSimilarRegions } from '../image/regions'
import { sharpen } from '../image/sharpen'
import { findFineLines } from '../lines/fine-lines'
import { liftStrokes } from '../lines/lift-strokes'
import { shrinkStrokeMask } from '../lines/shrink-strokes'
import { filterImage } from '../parallel/pool'
import { shadeWithMixes } from '../shading/mix'
import { shadeWithPatterns } from '../shading/shade'
import { flattenBackground } from '../tone/background'
import { enhanceDeepShadows } from '../tone/deep-shadows'
import { liftShadows } from '../tone/shadows'
import { TUNING } from '../tuning'
import type { EngineOptions, Pixels, Rgb } from '../types'
import { findBlendColors } from './blend'
import { chooseColors } from './choose-colors'
import { averageStrokeColors, drawFineLines, enhanceOutlines, paintStroke } from './lines'
import { drawThinLines, findThinLines } from './thin-lines'

// The general path for photos and drawings: clean the image, choose the colours, clean the result.
export async function convertWithFilters(
  pixels: Pixels,
  width: number,
  height: number,
  scale: number,
  palette: Rgb[],
  options: EngineOptions,
) {
  const count = width * height
  const large = { width: width * scale, height: height * scale }
  const toFinalSize = (data: Pixels) =>
    filterImage<Pixels>({ filter: 'downscale', data, width, height, scale })

  // 1. tone corrections on the large image
  let data = pixels
  if (options.flatBackground) flattenBackground(data, width * scale, height * scale)
  enhanceDeepShadows(data, width * scale, height * scale)
  // detail at final size, kept for the last step: deep shadows already opened, nothing else touched
  const detailSource = scale > 1 ? await toFinalSize(data) : data.slice()
  if (options.openShadows) {
    liftShadows(data, width * scale, height * scale, options.openShadows / 10)
  }

  // thin lines are read before any smoothing, and only where fine lines are asked for
  const thinLines = options.fineLines ? findThinLines(detailSource, width, height) : null

  // 2. set lines and strokes aside before smoothing would erase them
  const fineLines = options.fineLines
    ? findFineLines(data, width, height, scale, options.fineLines / 10)
    : null
  const smallDrawing = options.autoStroke && Math.min(width, height) <= 150
  const strokeLevel = options.cleanStroke || (smallDrawing ? 2 : 0)
  let stroke = null // { mask, colors } at final size
  if (strokeLevel) {
    const lifted = liftStrokes(data, width * scale, height * scale, strokeLevel, Math.max(2, scale))
    const mask = shrinkStrokeMask(lifted.mask, width, height, scale)
    const colors = averageStrokeColors(data, lifted.mask, mask, width, height, scale)
    stroke = { mask, colors }
    data = lifted.pixels
  }

  // 3. smooth, shrink, sharpen and even out
  if (options.smoothing > 0 && (scale > 1 || count > 3e5)) {
    data = await filterImage({ filter: 'median', data, ...large })
  }
  if (options.smoothing > 1) {
    const radius = Math.round(scale * (options.smoothing === 2 ? 0.5 : 1.25))
    if (radius) data = await filterImage({ filter: 'kuwahara', data, ...large, radius })
  }
  if (scale > 1) data = await toFinalSize(data)
  const smooth = data
  if (options.detail) {
    data = boostDimTexture(data, width, height)
    data = sharpen(data, width, height, options.detail * 0.3)
  }
  const source = data // colours before merging, so dithering keeps the gradients
  if (options.evenAreas > 0) data = mergeSimilarRegions(data, width, height, options.evenAreas)

  // 4. choose the colours
  const lab = palette.map((c) => rgbToLab(...c))
  const match = createPerceptualMatcher(options)
  const { chosen, indices: chosenIndices } = chooseColors(
    denoiseWanted(data, width, height),
    count,
    lab,
    match,
  )
  let indices: any = chosenIndices

  // 5. clean up and redraw lines
  if (options.cleanStray) {
    indices = mergeSmallIslands(indices, lab, width, height, options.cleanStray)
  }
  if (options.cleanStray > 1) {
    for (let pass = 0; pass < 2; pass++) removeBlendedPixels(indices, lab, width, height)
  }
  const protect = new Uint8Array(count) // lines and outlines that later steps must not repaint
  if (stroke) for (let i = 0; i < count; i++) protect[i] = stroke.mask[i]
  if (options.outlines) {
    indices = enhanceOutlines(indices, protect, chosen, lab, width, options.outlines)
  }
  if (stroke) paintStroke(indices, stroke, lab, match)
  if (fineLines) {
    indices = drawFineLines(indices, fineLines, protect, chosen, lab, match, width, height)
  }
  if (thinLines) {
    indices = drawThinLines(indices, thinLines, detailSource, protect, chosen, lab, match, width)
  }

  // 6. extras for dithering and artist shading
  const { blendColor, blendAmount } = findBlendColors(indices, stroke, source, lab, chosen)
  let shading: any = null
  if (options.shade && options.pattern === 'mix') {
    const calm = denoiseWanted(source, width, height)
    shading = shadeWithMixes(calm, indices, protect, palette, options)
  } else if (options.shade) {
    shading = shadeWithPatterns(
      smooth,
      indices,
      protect,
      lab,
      palette,
      options,
      width,
      height,
      createPerceptualMatcher,
    )
    const sharpened = sharpen(detailSource, width, height, TUNING.detail.sharpen)
    shading = refineDetail(
      sharpened,
      detailSource,
      shading,
      protect,
      lab,
      options,
      width,
      height,
      createPerceptualMatcher,
    )
  }
  return { indices, blendColor, blendAmount, source, width, height, shading }
}
