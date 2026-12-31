/** A small, quick conversion to look at while a large image converts. */

import type { ConvertResult, Settings } from '../../engine/types'
import { applyDithering } from '../dither/apply'
import { $ } from '../ui/dom'
import { applyBackgroundAndBorder, conversionInfo, createJob, toImage } from './job'
import { runPreview } from './runner'

// smaller results convert fast enough on their own
const LARGE = 8e5
const WIDTH = 320

let latest = 0

export function showPreview(width: number, height: number, settings: Settings) {
  const run = ++latest
  const canvas = $<HTMLCanvasElement>('preview')
  canvas.hidden = true
  if (width * height < LARGE) return
  const smallHeight = Math.max(1, Math.round((WIDTH * height) / width))
  const used = { ...settings, border: Math.min(settings.border, 2) }
  const { paletteIds, request } = createJob(WIDTH, smallHeight, used)
  runPreview(request, (result: ConvertResult) => {
    if (run !== latest) return
    const { width, height } = result
    const solid = applyBackgroundAndBorder(result.indices, width, height, used, paletteIds)
    const info = conversionInfo(result, solid, paletteIds)
    canvas.width = width
    canvas.height = height
    canvas
      .getContext('2d')
      .putImageData(toImage(applyDithering(solid, info, width, used), width, height), 0, 0)
    canvas.hidden = false
  })
}

// the full result is on screen: a preview that arrives now is too late
export function hidePreview() {
  latest++
  $('preview').hidden = true
}
