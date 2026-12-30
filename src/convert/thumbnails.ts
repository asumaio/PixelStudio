/** A preview of every style, one at a time. */

import { applyDithering } from '../dither/apply'
import type { ConvertResult } from '../engine/types'
import { styleSettings, withKeptChoices } from '../settings/style-cards'
import { state } from '../state'
import { all } from '../ui/dom'
import { applyBackgroundAndBorder, conversionInfo, createJob, toImage } from './job'
import { runThumbnail } from './runner'

// thumbnails of every style, one at a time
export function updateThumbnails() {
  clearTimeout(state.thumbnailTimer)
  const run = ++state.thumbnailRun
  if (!state.sourceImage || !state.ownedColors.size) return
  state.thumbnailTimer = window.setTimeout(() => {
    const cards = all('.card')
    const fitHeight = Math.round((100 * state.sourceImage.width) / state.sourceImage.height)
    const width = Math.min(150, state.sourceImage.width, fitHeight) || 8
    const height = Math.max(
      1,
      Math.round((width * state.sourceImage.height) / state.sourceImage.width),
    )
    const renderCard = (n: number) => {
      if (run !== state.thumbnailRun || n >= cards.length) return
      const card = cards[n]
      const used = withKeptChoices(styleSettings(card.dataset.id))
      used.border = Math.min(used.border, 2)
      const { paletteIds, request } = createJob(width, height, used)
      runThumbnail(request, (result: ConvertResult) => {
        if (run !== state.thumbnailRun) return
        const canvas = card.querySelector('canvas')
        canvas.width = width
        canvas.height = height
        const solid = applyBackgroundAndBorder(result.indices, width, height, used, paletteIds)
        const info = conversionInfo(result, solid, paletteIds)
        const dithered = applyDithering(solid, info, width, used)
        canvas.getContext('2d').putImageData(toImage(dithered, width, height), 0, 0)
        setTimeout(() => renderCard(n + 1), 10)
      })
    }
    renderCard(0)
  }, 500)
}
