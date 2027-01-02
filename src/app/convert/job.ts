/** Turns the source image and settings into an engine request and back. */

import { neighbors4 } from '../../engine/grid'
import type { ConvertResult, EngineOptions, Indices, Settings } from '../../engine/types'
import { ARTIST_PATTERNS } from '../dither/patterns'
import { activeColors, nearest } from '../palette/palette'
import { COLOR_ALGORITHMS } from '../settings/settings'
import { state } from '../state'
import type { ConversionPath, SourceImage } from '../types'
import { $ } from '../ui/dom'
import { adjustPixels } from './adjust'

// pixel art is converted at its true size: the original squares, or null
function pixelArtSource(width: number, settings: Settings, image = state.sourceImage) {
  const pix = image?.pix
  if (!pix) return null
  // the simple conversion keeps the squares only at their own size
  if (settings.mode === 'faithful') return width === pix.w ? pix : null
  const zones = settings.paintZones && settings.mode !== 'flat'
  return zones && width >= pix.w * 0.95 ? pix : null
}

// the part of the engine that will convert with these settings: they do not all read the same ones
export function conversionPath(width: number, settings: Settings): ConversionPath {
  if (settings.mode === 'mosaic') return 'mosaic'
  if (settings.mode === 'faithful') return 'faithful'
  if (pixelArtSource(width, settings)) return 'pixelArt'
  if (settings.paintZones) return 'zones'
  return settings.mode === 'flat' ? 'flat' : 'filter'
}

// Builds the request for the engine (see ../engine/convert.ts).
// Also returns paletteIds, which translates the engine's indices back to palette indices.
export function createJob(
  width: number,
  height: number,
  settings: Settings,
  image: SourceImage = state.sourceImage,
) {
  const pixelArt = pixelArtSource(width, settings, image)
  const requested = [width, height]
  if (pixelArt) {
    width = pixelArt.w
    height = pixelArt.h
  }

  // the engine gets the image `scale` times larger than the result
  const isFlat = settings.mode === 'flat'
  const scale =
    pixelArt || settings.mode === 'faithful'
      ? 1
      : isFlat
        ? Math.max(1, Math.min(8, Math.floor(Math.sqrt(4e6 / (width * height)))))
        : Math.max(1, Math.min(4, Math.floor(image.width / width)))

  const canvas = document.createElement('canvas')
  canvas.width = width * scale
  canvas.height = height * scale
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.imageSmoothingQuality = 'high'
  // flat colours and pixel art stay untouched unless a colour adjustment was asked for
  const recoloured =
    settings.grayscale ||
    settings.saturation !== 100 ||
    settings.contrast !== 100 ||
    settings.brightness !== 100 ||
    settings.hue ||
    (!pixelArt && settings.blur)
  if (recoloured || (!pixelArt && !isFlat)) {
    context.filter = `grayscale(${settings.grayscale}%) saturate(${settings.saturation}%) contrast(${settings.contrast}%) brightness(${settings.brightness}%) hue-rotate(${settings.hue}deg)`
    if (!pixelArt && settings.blur)
      context.filter += ` blur(${((settings.blur + 1) * scale) / 2}px)`
  }
  context.drawImage(pixelArt ? pixelArt.c : image, 0, 0, canvas.width, canvas.height)

  let paletteIds = activeColors()
  if (settings.blackWhite) {
    paletteIds = [
      ...new Set([nearest([0, 0, 0], paletteIds), nearest([255, 255, 255], paletteIds)]),
    ]
  }
  const [lightnessWeight, chromaWeight] =
    COLOR_ALGORITHMS[settings.colorMatching] || COLOR_ALGORITHMS.balanced
  const resized = pixelArt && (requested[0] !== width || requested[1] !== height)
  const options: EngineOptions = {
    ...settings,
    lightnessWeight,
    chromaWeight,
    isFlat,
    isPixelArt: !!pixelArt,
    outputSize: resized ? requested : null,
    shade: !!ARTIST_PATTERNS[settings.pattern],
    shadeStrength: settings.ditherStrength / 100,
    upscale: (width * scale) / image.width,
    sizeRatio: width / (image.referenceWidth ?? image.width),
  }
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
  adjustPixels(pixels, canvas.width, settings, pixelArt ? 0 : scale)
  return {
    paletteIds,
    request: {
      pixels,
      width,
      height,
      scale,
      palette: paletteIds.map((i) => state.paletteRgb[i]),
      options,
    },
  }
}

// Turns engine indices into palette indices, then removes the background and adds the sticker border.
export function applyBackgroundAndBorder(
  indices: Indices,
  width: number,
  height: number,
  settings: Settings,
  paletteIds: number[],
) {
  const result = Int16Array.from(indices, (k) => (k < 0 ? -1 : paletteIds[k]))
  const count = width * height
  const neighbors = (i: number) => neighbors4(i, width, count)

  if (settings.removeBackground) {
    // the most common colour on the edges is the background
    const edgeColors = new Map()
    const edge = []
    for (let i = 0; i < count; i++) {
      if (i < width || i >= count - width || i % width === 0 || i % width === width - 1) {
        edge.push(i)
        edgeColors.set(result[i], (edgeColors.get(result[i]) || 0) + 1)
      }
    }
    const background = [...edgeColors].sort((a, b) => b[1] - a[1])[0][0]
    const stack = edge.filter((i) => result[i] === background)
    while (stack.length) {
      const i = stack.pop()
      if (result[i] !== background || background < 0) continue
      result[i] = -1
      for (const j of neighbors(i)) if (j >= 0) stack.push(j)
    }
  }

  if (settings.border) {
    const rgb = settings.borderColor === 'black' ? [0, 0, 0] : [255, 255, 255]
    const color = nearest(rgb, paletteIds)
    let front = []
    for (let i = 0; i < count; i++) if (result[i] >= 0) front.push(i)
    for (let step = 0; step < settings.border; step++) {
      const next = []
      for (const i of front) {
        for (const j of neighbors(i)) {
          if (j >= 0 && result[j] < 0) {
            result[j] = color
            next.push(j)
          }
        }
      }
      front = next
    }
  }
  return result
}

// The data dithering needs, translated to palette indices.
export function conversionInfo(result: ConvertResult, indices: Indices, paletteIds: number[]) {
  const toPalette = (v: number) => (v < 0 ? -1 : paletteIds[v])
  const { shading, blendColor, blendAmount, source, width, height } = result
  return {
    paletteIds,
    source,
    hasBlend: !!blendColor,
    shading: shading && {
      primary: Int16Array.from(shading.primary, toPalette),
      secondary: Int16Array.from(shading.secondary, toPalette),
      level: shading.level,
    },
    blendAmount: blendAmount || new Uint8Array(width * height),
    // -1 = nothing to blend, -2 = stroke (never dotted)
    blendColor: Int16Array.from(indices, (v, i) => {
      if (v < 0 || !blendColor || blendColor[i] === -1) return -1
      return blendColor[i] === -2 ? -2 : paletteIds[blendColor[i]]
    }),
  }
}

export const targetSize = () => {
  const maxWidth = state.settings.mode === 'flat' ? 4000 : state.sourceImage.width
  const width = Math.max(8, Math.min(Math.round(+$('w').value) || 256, maxWidth, 4000))
  return [
    width,
    Math.max(1, Math.round((width * state.sourceImage.height) / state.sourceImage.width)),
  ]
}

// palette indices -> ImageData; with `onlyColor`, every other colour is faded
export function toImage(indices: Indices, width: number, height: number, onlyColor = -1) {
  const image = new ImageData(width, height)
  for (let i = 0; i < width * height; i++) {
    const k = indices[i]
    if (k < 0) continue
    const rgb = state.paletteRgb[k]
    const p = i * 4
    image.data[p] = rgb[0]
    image.data[p + 1] = rgb[1]
    image.data[p + 2] = rgb[2]
    image.data[p + 3] = onlyColor < 0 || onlyColor === k ? 255 : 35
  }
  return image
}
