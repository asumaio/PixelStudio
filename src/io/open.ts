/** Opening an image file. */

import { refresh } from '../convert/convert'
import { closeArea } from '../editor/area'
import { artLayer } from '../editor/canvas'
import { setTool } from '../editor/toolbar'
import { activeColors } from '../palette/palette'
import { syncControls } from '../settings/controls'
import { isModified, markStyle, styleSettings, withKeptChoices } from '../settings/style-cards'
import { state } from '../state'
import type { SourceImage } from '../types'
import { $ } from '../ui/dom'
import { translate } from '../ui/language'
import { startWidth } from '../ui/prefs'
import { looksFlat, looksPhoto, tooBusy } from './analyse'
import { detectPixelArt } from './pixel-art'

// make sure an SVG has its namespaces and is drawn large
function prepareSVG(text: string) {
  if (!/xmlns\s*=/.test(text)) {
    text = text.replace(/<svg\b/, '<svg xmlns="http://www.w3.org/2000/svg"')
  }
  if (/xlink:/.test(text) && !/xmlns:xlink/.test(text)) {
    text = text.replace(/<svg\b/, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"')
  }
  const document_ = new DOMParser().parseFromString(text, 'image/svg+xml')
  const svg = document_.documentElement
  if (svg.localName !== 'svg' || document_.getElementsByTagName('parsererror').length) {
    throw new Error('The SVG file is incomplete or broken.')
  }
  const box = (svg.getAttribute('viewBox') || '')
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  const attributeSize = (name: string) => {
    const value = svg.getAttribute(name) || ''
    return value.includes('%') ? 0 : parseFloat(value) || 0
  }
  const hasBox = box.length === 4 && box[2] > 0 && box[3] > 0
  const width = hasBox ? box[2] : attributeSize('width') || 300
  const height = hasBox ? box[3] : attributeSize('height') || 150
  const factor = 2000 / Math.max(width, height)
  if (!hasBox) svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
  svg.setAttribute('width', String(Math.round(width * factor)))
  svg.setAttribute('height', String(Math.round(height * factor)))
  return new XMLSerializer().serializeToString(document_)
}

/** A vector image has no pixel size: this is the width proposed for it. */
const VECTOR_WIDTH = 660

export const readImage = (url: string) =>
  new Promise<SourceImage>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = url
  })

// was this image already converted? Then every pixel is one of the person's paints
export function usesOnlyPaints(source: CanvasImageSource & { width: number; height: number }) {
  if (source.width * source.height > 16e6) return false
  const canvas = document.createElement('canvas')
  canvas.width = source.width
  canvas.height = source.height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(source, 0, 0)
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
  const paints = new Set(activeColors().map((i) => state.paletteRgb[i].join()))
  for (let p = 0; p < data.length; p += 4) {
    if (data[p + 3] >= 128 && !paints.has(`${data[p]},${data[p + 1]},${data[p + 2]}`)) return false
  }
  return true
}

// the style "auto" uses for this image
export function guessStyle(image) {
  if (image.pix) return 'draw'
  if (looksFlat(image)) return 'flat'
  return looksPhoto(image) ? 'photo' : 'draw'
}

// Starts converting `image`. `keepWidth` is used after a crop; `saved` are settings to restore.
export function setImage(image: any, keepWidth?: boolean, saved?: any) {
  closeArea()
  const keepChanges = keepWidth && isModified()
  image.pix ??= detectPixelArt(image)
  state.selection = null
  state.sourceImage = image
  state.rendered = null
  state.converted = null
  state.ditherMask = null
  state.artWidth = state.artHeight = 0
  artLayer.width = artLayer.height = 0
  state.highlightedColor = -1
  state.edits.clear()
  state.undoStack = []
  state.redoStack = []
  const maxWidth = keepWidth ? Math.max(8, image.width) : 4000
  $('w').value = String(Math.min(+$('w').value, maxWidth) || 256)
  $('drop').hidden = true
  $('zoombar').hidden = false
  state.autoStyleId = guessStyle(image)
  state.autoNeedsFilters = !image.pix && state.autoStyleId === 'draw' && tooBusy(image)
  if (saved) state.settings = saved
  // a project brings its own settings and no style
  else if (state.styleId && (!keepWidth || (state.styleId === 'auto' && !keepChanges)))
    state.settings = withKeptChoices(styleSettings(state.styleId))
  state.alreadyConverted = usesOnlyPaints(image.pix?.c ?? image)
  syncControls()
  setTool('pan')
  refresh()
}

function showProblem(message: string) {
  if (state.sourceImage) alert(translate(message))
  else $('dropmsg').textContent = String(message)
}

// reads a picked file into an image; SVG is redrawn large
export async function decodeFile(file: File) {
  const head = await file.slice(0, 2000).text()
  const isSVG =
    file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '') || /<svg[\s>]/i.test(head)
  if (!isSVG && /<!doctype html|<html/i.test(head)) {
    throw new Error('That is a web page, not the image. Download the original file.')
  }
  let image: SourceImage
  if (isSVG) {
    const svg = encodeURIComponent(prepareSVG(await file.text()))
    image = await readImage(`data:image/svg+xml;charset=utf-8,${svg}`)
  } else {
    const url = URL.createObjectURL(file)
    try {
      image = await readImage(url)
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  if (isSVG) image.referenceWidth = VECTOR_WIDTH
  image.pix = isSVG ? null : detectPixelArt(image)
  return { image, isSVG }
}

/** The widest a new image may start at. */
export const ownWidthOf = (image: SourceImage, isSVG: boolean) =>
  Math.min(
    isSVG ? VECTOR_WIDTH : image.width,
    Math.round(4000 * Math.min(1, image.width / image.height)),
  )

// opens a file chosen, dropped or pasted
export async function loadFile(file: File) {
  if (!file) return
  try {
    const { image, isSVG } = await decodeFile(file)
    state.originalImage = image
    // a new image starts untouched: only its colours change
    state.styleId = 'crisp'
    state.cropPast = []
    state.cropNext = []
    const ownWidth = ownWidthOf(image, isSVG)
    // an image that is already converted would lose its pixels in another size
    const width = usesOnlyPaints(image) ? ownWidth : startWidth(ownWidth)
    $('w').value = String(width)
    if (image.pix) $('w').value = String(image.pix.w)
    setImage(image)
    markStyle()
  } catch (error) {
    showProblem(
      error instanceof Error
        ? error.message
        : "Couldn't open that file. Use SVG, PNG, JPG or WebP.",
    )
  }
}
