/** Dithering on top of the solid colours, so that changing it is instant. */

import type { Indices, Settings } from '../../engine/types'
import { imageSettings } from '../editor/area'
import { paint } from '../editor/view'
import { updateControlVisibility } from '../settings/visibility'
import { state } from '../state'
import type { Conversion } from '../types'
import { closestPaletteColor, paintPicker, plainOklab } from './color'
import { createMixer } from './mixing'
import { ARTIST_PATTERNS, DIFFUSION_KERNELS, ditherThreshold, noise } from './patterns'
import { smoothAreas } from './placement'
import { secondColors } from './second-colors'

// Returns a copy of `solid` (palette indices) with the dithering of `settings` applied.
export function applyDithering(
  solid,
  info: Conversion,
  width: number,
  settings: Settings,
  mask?: Uint8Array,
) {
  return ARTIST_PATTERNS[settings.pattern]
    ? applyArtistPattern(solid, info, width, settings, mask)
    : applyClassicDithering(solid, info, width, settings, mask)
}

// the share of the second colour, as one of the levels the patterns know
const eighths = (share: number) =>
  share < 0.06 ? 0 : share < 0.19 ? 1 : share < 0.375 ? 2 : share < 0.625 ? 4 : 6

// is dithering wanted at pixel i? (the switch, overridden by the painted areas)
function dithersAt(i: number, settings: Settings, mask: Uint8Array) {
  const area = mask ? mask[i] : 0
  return area !== 2 && !!(settings.dither || area === 1)
}

function applyArtistPattern(
  solid,
  info: Conversion,
  width: number,
  settings: Settings,
  mask: Uint8Array,
) {
  const result = solid.slice()
  const shading = info.shading
  const isDot = ARTIST_PATTERNS[settings.pattern]
  const darker = new Map() // colour -> the closest other colour
  const ownDotColor = settings.ditherColor === 'sel'
  // conversions that drew no patterns (none at all, or nowhere) still mix two colours, in eighths
  const patterned = shading?.level.some(Boolean)
  const mixes = patterned || !info.source ? null : secondColors(solid, info)
  for (let i = 0; i < result.length; i++) {
    const color = solid[i]
    if (color < 0 || !dithersAt(i, settings, mask)) continue
    let a = shading ? shading.primary[i] : -1
    let b = shading ? shading.secondary[i] : -1
    let level = shading ? shading.level[i] : 0
    if (a < 0) a = color
    if (mixes) {
      b = mixes.blendColor[i]
      level = b < 0 ? 0 : eighths((mixes.blendAmount[i] / 255) * (settings.ditherStrength / 100))
    }
    // in a hand-painted area dots always show, even where the engine wants solid colour
    if (mask && mask[i] === 1 && (!level || ownDotColor)) {
      if (!darker.has(a))
        darker.set(a, closestPaletteColor(state.paletteRgb[a], info.paletteIds, a))
      b = ownDotColor ? state.currentColor : darker.get(a)
      level = level || 2
    }
    result[i] = level && b >= 0 && isDot(i % width, (i / width) | 0, level) ? b : a
  }
  if (settings.pattern === 'bands' && shading) {
    flattenBands(result, solid, info, width, settings, mask)
  }
  return result
}

// Flat bands: each mix becomes the solid colour of the same hue; only the transition line keeps dots.
function flattenBands(
  result: Indices,
  solid,
  info: Conversion,
  width: number,
  settings: Settings,
  mask: Uint8Array,
) {
  const { primary, secondary, level } = info.shading
  const paletteLab = state.paletteRgb.map(plainOklab)
  const cache = new Map()
  const toLinear = (v: number) => (v / 255) ** 2.2

  // the solid colour that replaces a mix of colours a and b
  const solidFor = (a: number, b: number, eighths: number) => {
    const key = (a * 256 + b) * 8 + eighths
    let best = cache.get(key)
    if (best !== undefined) return best
    const mixed = [0, 1, 2].map((c) => {
      const linear =
        toLinear(state.paletteRgb[a][c]) * (1 - eighths / 8) +
        (toLinear(state.paletteRgb[b][c]) * eighths) / 8
      return 255 * linear ** (1 / 2.2)
    })
    const wanted = plainOklab(mixed)
    const wantedChroma = Math.hypot(wanted[1], wanted[2])
    let bestScore = 9
    for (const k of info.paletteIds) {
      const lab = paletteLab[k]
      const chroma = Math.hypot(lab[1], lab[2])
      const abDistance = (lab[1] - wanted[1]) ** 2 + (lab[2] - wanted[2]) ** 2
      const hueDistance = Math.max(0, abDistance - (chroma - wantedChroma) ** 2)
      let penalty: number
      if (wantedChroma > 0.012) {
        const limit = wantedChroma * (wantedChroma < 0.035 ? 1.6 : 2.2)
        penalty =
          4 * hueDistance + (chroma < 0.012 ? 0.02 : 0) + 4 * Math.max(0, chroma - limit) ** 2
      } else {
        penalty = 6 * chroma * chroma
      }
      const score = (lab[0] - wanted[0]) ** 2 + abDistance + penalty
      if (score < bestScore) {
        bestScore = score
        best = k
      }
    }
    cache.set(key, best)
    return best
  }

  for (let i = 0; i < result.length; i++) {
    if (secondary[i] >= 0 && level[i] && dithersAt(i, settings, mask)) {
      result[i] = solidFor(primary[i], secondary[i], level[i])
    }
  }
  // checkerboard along the border between two similar bands
  const flat = result.slice()
  for (let i = 0; i < result.length; i++) {
    const checker = ((i % width) + ((i / width) | 0)) % 2
    if (flat[i] < 0 || secondary[i] < 0 || !dithersAt(i, settings, mask) || checker) continue
    for (const j of [i + width, i - width, (i + 1) % width ? i + 1 : -1, i % width ? i - 1 : -1]) {
      const other = flat[j]
      if (other === undefined || other < 0 || other === flat[i]) continue
      if (secondary[j] < 0 && flat[j] !== solid[j]) continue
      const p = paletteLab[other]
      const q = paletteLab[flat[i]]
      if ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 > 0.03) continue
      result[i] = other
      break
    }
  }
}

// ordered patterns, noise and error diffusion
function applyClassicDithering(
  solid,
  info: Conversion,
  width: number,
  settings: Settings,
  mask: Uint8Array,
) {
  const result = solid.slice()
  const { source, paletteIds } = info
  const kernel = DIFFUSION_KERNELS[settings.pattern]
  // diffusion reads the original itself; ordered patterns need a second colour per pixel
  const { blendColor, blendAmount } =
    info.hasBlend || kernel || !source ? info : secondColors(solid, info)
  // "only smooth areas": edges and textures stay solid, unless painted by hand
  const smooth =
    settings.ditherPlacement === 'smooth' && source
      ? smoothAreas(source, width, result.length / width)
      : null
  // empty pixels and strokes are never dotted
  const active = (i: number) =>
    result[i] >= 0 &&
    blendColor[i] !== -2 &&
    dithersAt(i, settings, mask) &&
    (!smooth || smooth[i] === 1 || mask?.[i] === 1)

  if (kernel && source) {
    const error = new Float32Array(result.length * 3)
    const strength = settings.ditherStrength / 100
    // "Reduce only" continues with the measure that chose its colours
    const pickPaint = paintPicker(
      paletteIds,
      settings.mode === 'faithful' ? settings.reduceMatching : 'redmean',
    )
    for (let n = 0; n < result.length; n++) {
      const row = (n / width) | 0
      // every other row right to left, so that the error doesn't drift one way
      const direction = settings.serpentine && row % 2 ? -1 : 1
      const x = direction > 0 ? n % width : width - 1 - (n % width)
      const i = row * width + x
      if (!active(i)) continue
      const wanted = [0, 1, 2].map((c) =>
        Math.max(0, Math.min(255, source[i * 4 + c] + error[i * 3 + c])),
      )
      const pick = pickPaint(wanted)
      result[i] = pick
      for (const [ahead, dy, share] of kernel) {
        const dx = ahead * direction
        const j = i + dy * width + dx
        if (x + dx < 0 || x + dx >= width || j >= result.length || !active(j)) continue
        for (let c = 0; c < 3; c++) {
          error[j * 3 + c] +=
            (wanted[c] - state.paletteRgb[pick][c]) * share * Math.min(1, strength)
        }
      }
    }
    return result
  }

  if (settings.pattern === 'mixing' && source) {
    const paintAt = createMixer(state.paletteRgb, paletteIds, settings.ditherStrength)
    for (let i = 0; i < result.length; i++) {
      if (!active(i)) continue
      const rgb = [source[i * 4], source[i * 4 + 1], source[i * 4 + 2]]
      result[i] = paintAt(rgb, i % width, (i / width) | 0)
    }
    return result
  }

  const darker = new Map()
  for (let i = 0; i < result.length; i++) {
    if (!active(i)) continue
    const x = i % width
    const y = (i / width) | 0
    let other = blendColor[i]
    let amount = blendAmount[i] / 255
    const painted = mask && mask[i] === 1
    // in a hand-painted area dots always show, even on solid colours
    if (settings.ditherColor === 'sel') {
      other = state.currentColor
      amount = Math.max(amount, 0.3)
    } else if (painted && (other < 0 || amount < 0.2)) {
      if (!darker.has(result[i])) {
        darker.set(
          result[i],
          closestPaletteColor(state.paletteRgb[result[i]], paletteIds, result[i]),
        )
      }
      other = darker.get(result[i])
      amount = 0.3
    }
    if (other < 0) continue
    const limit =
      settings.pattern === 'noise' ? noise(x, y) : ditherThreshold(settings.pattern, x, y)
    if ((amount * settings.ditherStrength) / 100 > limit) result[i] = other
  }
  return result
}

// apply the dithering again after it (or the painted areas) changed
export function redither() {
  if (state.converted) {
    state.rendered = applyDithering(
      state.converted,
      state.conversion,
      state.artWidth,
      imageSettings(),
      state.ditherMask,
    )
    paint()
    // the dot colour appears once some area is painted with dots
    updateControlVisibility()
  }
}
