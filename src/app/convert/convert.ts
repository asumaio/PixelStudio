/** Converts the current image and shows the result. */

import type { ConvertResult } from '../../engine/types'
import { applyDithering } from '../dither/apply'
import { closeArea, imageSettings } from '../editor/area'
import { artLayer } from '../editor/canvas'
import { scheduleArea } from '../editor/selection'
import { renderToolOptions } from '../editor/toolbar'
import { fit, paint } from '../editor/view'
import { updateControlVisibility } from '../settings/visibility'
import { state } from '../state'
import { $, all } from '../ui/dom'
import { notice } from '../ui/notice'
import { applyBackgroundAndBorder, conversionInfo, createJob, targetSize } from './job'
import { hidePreview, showPreview } from './preview'
import { runConversion } from './runner'
import { updateThumbnails } from './thumbnails'

// converts again after a change in the panel: the selected area, or the whole image
export function schedule() {
  if (state.imageKept) return scheduleArea()
  scheduleImage()
}

function scheduleImage() {
  if (!state.sourceImage) return
  clearTimeout(state.conversionTimer)
  state.conversionTimer = window.setTimeout(convert, 200)
}

export function refresh() {
  scheduleImage()
  updateThumbnails()
}

// the size button that matches the width stands out
function markSize(width: number) {
  for (const button of all('#sizes button')) {
    const { px, f } = button.dataset
    const own = px ? +px : Math.min(state.sourceImage.width, 4000) / +f
    button.classList.toggle('on', Math.round(own) === width)
  }
}

function convert() {
  const [width, height] = targetSize()
  const used = { ...imageSettings() }
  $('hh').textContent = String(height)
  markSize(width)
  if (!state.ownedColors.size) {
    return notice('Turn on at least one colour in the palette.')
  }
  const { paletteIds, request } = createJob(width, height, used)
  document.body.classList.add('has-image')
  $('busy').hidden = false
  $('export').disabled = $('saveP').disabled = true
  showPreview(width, height, used)
  runConversion(
    request,
    (result: ConvertResult) => showResult(result, used, paletteIds),
    () => {
      hidePreview()
      $('busy').hidden = true
      notice('Conversion failed. Try a smaller size.')
    },
  )
}

function showResult(result: ConvertResult, used, paletteIds: number[]) {
  const resized =
    result.width !== state.artWidth || result.height !== state.artHeight || !state.rendered
  state.artWidth = result.width
  state.artHeight = result.height
  state.converted = applyBackgroundAndBorder(
    result.indices,
    state.artWidth,
    state.artHeight,
    used,
    paletteIds,
  )
  state.conversion = conversionInfo(result, state.converted, paletteIds)
  if (!state.ditherMask || state.ditherMask.length !== state.artWidth * state.artHeight) {
    state.ditherMask = new Uint8Array(state.artWidth * state.artHeight)
    state.selection = null
    closeArea()
  }
  state.rendered = applyDithering(
    state.converted,
    state.conversion,
    state.artWidth,
    used,
    state.ditherMask,
  )
  // hand edits only survive while the size stays the same
  if (artLayer.width !== state.artWidth || artLayer.height !== state.artHeight) {
    artLayer.width = state.artWidth
    artLayer.height = state.artHeight
    state.edits.clear()
    state.undoStack = []
    state.redoStack = []
  }
  hidePreview()
  $('busy').hidden = true
  $('export').disabled = $('saveP').disabled = false
  paint()
  if (resized) fit()
  updateControlVisibility()
  renderToolOptions()
  const pixelArt = state.sourceImage.pix
  if (pixelArt && state.settings.paintZones && state.artWidth === pixelArt.w) {
    notice(
      `Pixel art at its true size, ${state.artWidth}×${state.artHeight}` +
        (pixelArt.g > 1 ? ': each square became 1 pixel.' : '.'),
    )
  }
  state.onConverted?.()
  state.onConverted = null
}
