/**
 * Converts many images at once with the style, palette and width in use, and saves the results
 * as PNG files in one zip.
 */

import type { ConvertRequest, ConvertResult } from '../../engine/types'
import { applyBackgroundAndBorder, conversionInfo, createJob } from '../convert/job'
import { createRunner } from '../convert/runner'
import { applyDithering } from '../dither/apply'
import { imageSettings } from '../editor/area'
import { tooBusy } from '../io/analyse'
import { decodeFile, guessStyle, ownWidthOf, usesOnlyPaints } from '../io/open'
import { PRESETS } from '../settings/presets'
import { isModified, withKeptChoices } from '../settings/style-cards'
import { state } from '../state'
import type { SourceImage } from '../types'
import { $ } from '../ui/dom'
import { notice } from '../ui/notice'
import { saveBlob } from './download'
import { indexedPng } from './indexed-png'
import { type Entry, uniqueName, zip } from './zip'

const run = createRunner()

const convertOne = (request: ConvertRequest) =>
  new Promise<ConvertResult>((resolve, reject) => run(request, resolve, reject))

// "Automatic" chooses again for every image, unless its values were changed by hand
function settingsFor(image: SourceImage) {
  const automatic = state.styleId === 'auto' && !isModified()
  if (!automatic) return { ...imageSettings() }
  const id = guessStyle(image)
  const settings = withKeptChoices(PRESETS.find((preset) => preset.id === id)!.settings!)
  if (!image.pix && id === 'draw' && tooBusy(image)) settings.paintZones = 0
  return settings
}

async function convertFile(file: File, wanted: number) {
  const { image, isSVG } = await decodeFile(file)
  const own = ownWidthOf(image, isSVG)
  const settings = settingsFor(image)
  // pixel art and images already converted keep their pixels
  const width = image.pix
    ? image.pix.w
    : usesOnlyPaints(image)
      ? own
      : Math.max(8, Math.min(wanted, own))
  const height = Math.max(1, Math.round((width * image.height) / image.width))
  const { paletteIds, request } = createJob(width, height, settings, image)
  const result = await convertOne(request)
  const solid = applyBackgroundAndBorder(
    result.indices,
    result.width,
    result.height,
    settings,
    paletteIds,
  )
  const info = conversionInfo(result, solid, paletteIds)
  const pixels = applyDithering(solid, info, result.width, settings)
  return indexedPng(pixels, result.width, result.height, state.paletteRgb)
}

let running = false

export async function convertMany(files: File[]) {
  if (!files.length || running) return
  if (!state.ownedColors.size) return notice('Turn on at least one colour in the palette.')
  running = true
  const wanted = Math.round(+$('w').value) || 256
  const entries: Entry[] = []
  const names = new Set<string>()
  let failed = 0
  for (const [n, file] of files.entries()) {
    notice(`Converting ${n + 1} of ${files.length}…`)
    try {
      const data = await convertFile(file, wanted)
      entries.push({ name: uniqueName(file.name.replace(/\.[^.]+$/, ''), names), data })
    } catch (error) {
      console.error(error)
      failed++
    }
  }
  running = false
  if (!entries.length) return notice('No image could be converted.')
  saveBlob(zip(entries), 'pixelstudio-images.zip')
  notice(
    failed
      ? `${entries.length} images converted, ${failed} failed.`
      : `${entries.length} images converted.`,
  )
}
