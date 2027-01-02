/** A preview of every style. */

import type { ConvertResult } from '../../engine/types'
import { applyDithering } from '../dither/apply'
import { styleSettings, withKeptChoices } from '../settings/style-cards'
import { state } from '../state'
import { all } from '../ui/dom'
import { applyBackgroundAndBorder, conversionInfo, createJob, toImage } from './job'
import { createRunner, type Runner, runConversion } from './runner'

// several styles are drawn side by side, leaving cores free for the page and the main conversion
const LANES = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 2))
const lanes: Runner[] = Array.from({ length: LANES }, () => createRunner({ alone: true }))

// thumbnails of every style
export function updateThumbnails() {
  clearTimeout(state.thumbnailTimer)
  const run = ++state.thumbnailRun
  if (!state.sourceImage || !state.ownedColors.size) return
  state.thumbnailTimer = window.setTimeout(async () => {
    // the image itself comes first
    await runConversion.whenIdle()
    if (run !== state.thumbnailRun) return
    const cards = all('.card')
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
    let next = 0
    const renderCard = (lane: Runner) => {
      if (run !== state.thumbnailRun || next >= cards.length) return
      const card = cards[next++]
      const used = withKeptChoices(styleSettings(card.dataset.style))
      used.border = Math.min(used.border, 2)
      const { paletteIds, request } = createJob(width, height, used)
      lane(request, (result: ConvertResult) => {
        if (run !== state.thumbnailRun) return
        const canvas = card.querySelector('canvas')
        canvas.width = cropWidth
        canvas.height = cropHeight
        const solid = applyBackgroundAndBorder(result.indices, width, height, used, paletteIds)
        const info = conversionInfo(result, solid, paletteIds)
        const dithered = applyDithering(solid, info, width, used)
        canvas.getContext('2d').putImageData(toImage(dithered, width, height), -left, -top)
        setTimeout(() => renderCard(lane), 10)
      })
    }
    for (const lane of lanes) renderCard(lane)
  }, 500)
}
