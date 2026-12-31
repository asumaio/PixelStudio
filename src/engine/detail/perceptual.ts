/**
 * Error-driven redrawing of the important parts: each pixel takes the colour that makes the picture,
 * seen slightly blurred, closest to the original, while still grouping with its neighbours. A search
 * in the style of direct binary search halftoning (Analoui & Allebach, 1992), with an artist's
 * colour matching and a penalty for lone pixels.
 */

import { createColorMatcher } from '../color/matcher'
import { rgbToLab } from '../color/space'
import { importanceMap } from '../importance/map'
import { TUNING } from '../tuning'
import type { EngineOptions, Indices, Pixels, Rgb } from '../types'

// 5x5 gaussian standing for what the eye blurs together
const BLUR = (() => {
  const weights: number[] = []
  let total = 0
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const w = Math.exp(-(dx * dx + dy * dy) / (2 * TUNING.redraw.blurSigma ** 2))
      weights.push(w)
      total += w
    }
  }
  return weights.map((w) => w / total)
})()

const STEP_X = [-1, 0, 1, -1, 1, -1, 0, 1]
const STEP_Y = [-1, -1, -1, 0, 0, 1, 1, 1]

const BLUR_ENERGY = BLUR.reduce((sum, w) => sum + w * w, 0)

// pixels on or next to a clear edge: in a drawing only lines and lettering are redrawn, so that the
// soft shading of a cheek or a sky stays the clean colour it was painted with
function nearEdges(labs: Float32Array, opaque: Uint8Array, width: number, height: number) {
  const near = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      for (const j of [x < width - 1 ? i + 1 : i, y < height - 1 ? i + width : i]) {
        if (!opaque[i] || !opaque[j]) continue
        const gap =
          (labs[i * 3] - labs[j * 3]) ** 2 +
          (labs[i * 3 + 1] - labs[j * 3 + 1]) ** 2 +
          (labs[i * 3 + 2] - labs[j * 3 + 2]) ** 2
        if (gap < TUNING.redraw.lineGap) continue
        for (const at of [i, j]) {
          const ax = at % width
          const ay = (at / width) | 0
          for (let v = Math.max(0, ay - 1); v <= Math.min(height - 1, ay + 1); v++) {
            near.fill(1, v * width + Math.max(0, ax - 1), v * width + Math.min(width, ax + 2))
          }
        }
      }
    }
  }
  return near
}

// Returns the new picture and which pixels were redrawn. `shown` is what is on screen now.
export function redrawImportant(
  original: Pixels,
  shown: Indices,
  width: number,
  height: number,
  palette: Rgb[],
  options: EngineOptions,
) {
  const t = TUNING.redraw
  // drawings are painted in solid colours; photos may mix two of them to follow a soft tone
  const blurWeight = options.paintZones ? t.drawingBlurWeight : t.blurWeight
  const count = width * height
  const lab = palette.map((c) => rgbToLab(...c))
  const match = createColorMatcher(options)
  const labs = new Float32Array(count * 3)
  const opaque = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    if (shown[i] < 0 || original[i * 4 + 3] < 128) continue
    opaque[i] = 1
    labs.set(rgbToLab(original[i * 4], original[i * 4 + 1], original[i * 4 + 2]), i * 3)
  }
  const importance = importanceMap(labs, opaque, width, height)
  const threshold = t.threshold + (3 - options.detail) * t.thresholdStep

  // what to imitate: the original with its lightness edges slightly exaggerated
  const wanted = labs.slice()
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      const around =
        (labs[(i - 1) * 3] + labs[(i + 1) * 3] + labs[(i - width) * 3] + labs[(i + width) * 3]) / 4
      const change = t.sharpen * (labs[i * 3] - around)
      wanted[i * 3] += Math.max(-t.sharpenLimit, Math.min(t.sharpenLimit, change))
    }
  }

  // the best paints for each pixel to be redrawn
  const free = new Uint8Array(count)
  const result = shown.slice()
  const cache = new Map<number, { best: number[]; scores: Float64Array }>()
  const candidates = new Array<{ best: number[]; scores: Float64Array }>(count)
  const lines = options.paintZones ? nearEdges(labs, opaque, width, height) : null
  for (let i = 0; i < count; i++) {
    if (!opaque[i] || importance[i] < threshold || (lines && !lines[i])) continue
    free[i] = 1
    const c = [wanted[i * 3], wanted[i * 3 + 1], wanted[i * 3 + 2]]
    // colours this close share their scores
    const key =
      Math.round(c[0] * 100) * 65536 +
      Math.round((c[1] + 0.5) * 128) * 256 +
      Math.round((c[2] + 0.5) * 128)
    let entry = cache.get(key)
    if (!entry) {
      const scores = Float64Array.from(lab, (l) => match(c, l))
      const best: number[] = []
      for (let k = 0; k < lab.length; k++) {
        let at = best.length
        while (at > 0 && scores[best[at - 1]] > scores[k]) at--
        if (at < t.candidates) best.splice(at, 0, k)
        if (best.length > t.candidates) best.pop()
      }
      cache.set(key, (entry = { best, scores }))
    }
    candidates[i] = entry
    result[i] = entry.best[0]
  }

  // blurred difference between the picture and the original
  const error = new Float32Array(count * 3)
  const spread = (i: number, dl: number, da: number, db: number) => {
    const x = i % width
    const y = (i / width) | 0
    for (let dy = -2, k = 0; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++, k++) {
        if (x + dx < 0 || y + dy < 0 || x + dx >= width || y + dy >= height) continue
        const p = (i + dy * width + dx) * 3
        error[p] += BLUR[k] * dl
        error[p + 1] += BLUR[k] * da
        error[p + 2] += BLUR[k] * db
      }
    }
  }
  for (let i = 0; i < count; i++) {
    if (!opaque[i]) continue
    const paint = lab[result[i]]
    spread(i, paint[0] - labs[i * 3], paint[1] - labs[i * 3 + 1], paint[2] - labs[i * 3 + 2])
  }

  const around = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1]
  const closeness = [0.6, 1, 0.6, 1, 1, 0.6, 1, 0.6]
  const likeness = new Float64Array(8)
  const colours = new Int32Array(8)
  const tried = new Int32Array(lab.length)
  let visit = 0
  // after the first pass, only the surroundings of a change need another look
  let pending = new Uint8Array(count).fill(1)
  for (let pass = 0; pass < t.passes; pass++) {
    let moved = 0
    const next = new Uint8Array(count)
    for (let i = 0; i < count; i++) {
      if (!free[i] || !pending[i]) continue
      const x = i % width
      const y = (i / width) | 0
      const own = result[i]
      const now = lab[own]
      // the blurred error around this pixel, weighted by how much each place sees it
      let g0 = 0
      let g1 = 0
      let g2 = 0
      for (let dy = -2, k = 0; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++, k++) {
          if (x + dx < 0 || y + dy < 0 || x + dx >= width || y + dy >= height) continue
          const p = (i + dy * width + dx) * 3
          g0 += BLUR[k] * error[p]
          g1 += BLUR[k] * error[p + 1]
          g2 += BLUR[k] * error[p + 2]
        }
      }
      likeness.fill(0)
      for (let n = 0; n < 8; n++) {
        const nx = x + STEP_X[n]
        const ny = y + STEP_Y[n]
        colours[n] = -1
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
        const p = i + around[n]
        if (!opaque[p]) continue
        colours[n] = result[p]
        const gap =
          (labs[i * 3] - labs[p * 3]) ** 2 +
          2 * ((labs[i * 3 + 1] - labs[p * 3 + 1]) ** 2 + (labs[i * 3 + 2] - labs[p * 3 + 2]) ** 2)
        likeness[n] = closeness[n] / (1 + gap / t.edgeGap)
      }
      // the more important the pixel, the less it gives way to its neighbours; where the original
      // is one even colour, it gives way much more, so that no dots appear on a clean surface
      let flatness = 0
      for (let n = 0; n < 8; n++) if (colours[n] >= 0) flatness += likeness[n] / 6.4
      const grouping = t.grouping * (1.5 - importance[i]) * (1 + t.flatGrouping * flatness ** 6)
      const cost = (k: number) => {
        const dl = lab[k][0] - now[0]
        const da = lab[k][1] - now[1]
        const db = lab[k][2] - now[2]
        let total =
          candidates[i].scores[k] +
          blurWeight *
            (2 * (dl * g0 + 2 * da * g1 + 2 * db * g2) +
              BLUR_ENERGY * (dl * dl + 2 * da * da + 2 * db * db))
        let alike = 0
        for (let n = 0; n < 8; n++) {
          if (colours[n] < 0) continue
          if (colours[n] === k) alike += likeness[n]
          else total += grouping * likeness[n]
        }
        if (!alike) total += t.lonePenalty
        return total
      }
      tried[own] = ++visit
      let best = own
      let bestCost = cost(own)
      const consider = (k: number) => {
        // neighbours often repeat a colour: each one is weighed once
        if (tried[k] === visit) return
        tried[k] = visit
        const value = cost(k)
        if (value < bestCost - 1e-7) {
          bestCost = value
          best = k
        }
      }
      for (const k of candidates[i].best) consider(k)
      for (let n = 0; n < 8; n++) if (colours[n] >= 0) consider(colours[n])
      if (best === own) continue
      moved++
      result[i] = best
      spread(i, lab[best][0] - now[0], lab[best][1] - now[1], lab[best][2] - now[2])
      for (let v = Math.max(0, y - 2); v <= Math.min(height - 1, y + 2); v++) {
        const left = v * width + Math.max(0, x - 2)
        const right = v * width + Math.min(width - 1, x + 2) + 1
        next.fill(1, left, right)
        pending.fill(1, left, right)
      }
    }
    pending = next
    if (moved < count * 0.001) break
  }
  return { indices: result, redrawn: free, importance }
}
