/** A preview of every style, one at a time. */

import { applyDithering } from '../dither/apply'
import type { ConvertResult } from '../engine/types'
import { previewStyle, styleSettings, withKeptChoices } from '../settings/style-cards'
import { state } from '../state'
import type { Method } from '../types'
import { all } from '../ui/dom'
import { applyBackgroundAndBorder, conversionInfo, createJob, toImage } from './job'
import { runThumbnail } from './runner'

// thumbnails of every style, one at a time
export function updateThumbnails() {
  clearTimeout(state.thumbnailTimer)
  const run = ++state.thumbnailRun
  if (!state.sourceImage || !state.ownedColors.size) return
  state.thumbnailTimer = window.setTimeout(() => {
    const cards = all('#methods .card')
    const { width: sourceWidth, height: sourceHeight } = state.sourceImage
    const fitHeight = Math.round((420 * sourceWidth) / sourceHeight)
    const width = Math.min(300, sourceWidth, fitHeight) || 8
    const height = Math.max(1, Math.round((width * sourceHeight) / sourceWidth))
    // the preview zooms on the upper middle, where faces usually are
    const share = width < 100 ? 1 : width > height ? 0.75 : 0.55
    const cropWidth = Math.round(Math.min(width * share, (height * 4) / 3))
    const cropHeight = Math.round((cropWidth * 3) / 4)
    const left = Math.round((width - cropWidth) / 2)
    const top = Math.max(
      0,
      Math.min(height - cropHeight, Math.round(height * 0.3 - cropHeight / 2)),
    )
    const renderCard = (n: number) => {
      if (run !== state.thumbnailRun || n >= cards.length) return
      const card = cards[n]
      const method = card.dataset.method as Method
      const used = withKeptChoices(styleSettings(previewStyle(method)))
      used.border = Math.min(used.border, 2)
      const { paletteIds, request } = createJob(width, height, used)
      runThumbnail(request, (result: ConvertResult) => {
        if (run !== state.thumbnailRun) return
        const canvas = card.querySelector('canvas')
        canvas.width = cropWidth
        canvas.height = cropHeight
        const solid = applyBackgroundAndBorder(result.indices, width, height, used, paletteIds)
        const info = conversionInfo(result, solid, paletteIds)
        const dithered = applyDithering(solid, info, width, used)
        canvas.getContext('2d').putImageData(toImage(dithered, width, height), -left, -top)
        setTimeout(() => renderCard(n + 1), 10)
      })
    }
    renderCard(0)
  }, 500)
}
