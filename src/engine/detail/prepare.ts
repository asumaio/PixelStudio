/** Analysis of the original before the per-pixel pass. */

import { matchParameters } from '../color/matcher'
import { chroma, rgbToLab } from '../color/space'
import { TUNING } from '../tuning'
import type { Lab, Pixels, Shading } from '../types'
import { withKernels } from '../wasm/kernels'

// how much lightness and colour move within a 2 pixel radius
export function measureTexture(wanted: Float32Array, active: Uint8Array, { width, height, count }) {
  const texture = new Float32Array(count)
  return withKernels(({ kernels, put, room, get }) => {
    const to = room(texture)
    kernels.measure_texture(put(wanted), put(active), to, width, height)
    return get(to, texture)
  })
}

// sharpens `wanted` and gives dark greens and browns more contrast and colour,
// like picking two neighbouring paints by hand
export function boostShadowContrast(
  wanted: Float32Array,
  plain: Pixels,
  active: Uint8Array,
  { width, height, count },
) {
  const t = TUNING.detail
  const smooth = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    if (active[i]) {
      smooth.set(rgbToLab(plain[i * 4], plain[i * 4 + 1], plain[i * 4 + 2]), i * 3)
    }
  }
  withKernels(({ kernels, put, get }) => {
    const changed = put(wanted)
    kernels.boost_shadow_contrast(
      changed,
      put(smooth),
      put(active),
      width,
      height,
      t.edgeSharpening,
      t.shadowContrastFloor,
      t.contrastDeadZone,
      t.localContrast,
      t.shadowColorBoost,
    )
    get(changed, wanted)
  })
}

// next to a strong edge, the darker pixel may not use a paint much more colourful than its surroundings
export function limitHalos(wanted: Float32Array, active: Uint8Array, { width, height, count }) {
  const cap = new Float32Array(count).fill(9)
  return withKernels(({ kernels, put, get }) => {
    const limits = put(cap)
    kernels.limit_halos(put(wanted), put(active), limits, width, height)
    return get(limits, cap)
  })
}

// a dotted zone that already gives the right colour stays, even next to letters and outlines
export function keepGoodPatterns(
  free,
  shading: Shading,
  wanted: Float32Array,
  texture,
  plain,
  active,
) {
  const count = active.length
  const keyOf = (i: number) =>
    (shading.primary[i] * 256 + shading.secondary[i]) * 8 + shading.level[i]
  // average colour of the calm pixels of each pattern
  const sums = new Map()
  for (let i = 0; i < count; i++) {
    if (!active[i] || shading.secondary[i] < 0) continue
    let sum = sums.get(keyOf(i))
    if (!sum) sums.set(keyOf(i), (sum = [0, 0, 0, 0]))
    if (texture[i] <= TUNING.detail.textureThreshold) {
      sum[3]++
      for (let c = 0; c < 3; c++) sum[c] += wanted[i * 3 + c]
    }
  }
  for (let i = 0; i < count; i++) {
    if (!free[i] || shading.secondary[i] < 0) continue
    const sum = sums.get(keyOf(i))
    if (sum[3] < 30) continue
    const c = rgbToLab(plain[i * 4], plain[i * 4 + 1], plain[i * 4 + 2])
    const w = 1.5 // colour counts more than lightness
    const distance = Math.hypot(
      c[0] - sum[0] / sum[3],
      w * (c[1] - sum[1] / sum[3]),
      w * (c[2] - sum[2] / sum[3]),
    )
    if (distance < TUNING.detail.sameColorTolerance) free[i] = 0
  }
}

// flat background: pixels with the background colour stay background, even next to a stroke
export function keepBackground(
  free,
  current,
  shading: Shading,
  wanted: Float32Array,
  active,
  colorCount: number,
) {
  const count = active.length
  const n = new Float64Array(colorCount)
  const mean = new Float64Array(colorCount * 3)
  const spread = new Float64Array(colorCount)
  for (let i = 0; i < count; i++) {
    if (!active[i] || shading.secondary[i] >= 0) continue
    const k = current[i]
    n[k]++
    for (let c = 0; c < 3; c++) {
      mean[k * 3 + c] += wanted[i * 3 + c]
      spread[k] += wanted[i * 3 + c] ** 2
    }
  }
  for (let k = 0; k < colorCount; k++) {
    if (!n[k]) continue
    let meanSquared = 0
    for (let c = 0; c < 3; c++) {
      mean[k * 3 + c] /= n[k]
      meanSquared += mean[k * 3 + c] ** 2
    }
    spread[k] = Math.sqrt(Math.max(0, spread[k] / n[k] - meanSquared))
  }
  for (let i = 0; i < count; i++) {
    if (!free[i] || shading.secondary[i] >= 0) continue
    const k = current[i]
    const distance = Math.hypot(
      wanted[i * 3] - mean[k * 3],
      wanted[i * 3 + 1] - mean[k * 3 + 1],
      wanted[i * 3 + 2] - mean[k * 3 + 2],
    )
    if (n[k] > count * 0.2 && spread[k] < 0.06 && distance < 0.04) free[i] = 0
  }
}

/** The paints ranked for the free pixels; pixels of nearly the same colour share an entry. */
export interface Candidates {
  /** Per free pixel: its entry. */
  entryOf: Int32Array
  /** Per entry: the score of every paint. */
  scores: Float64Array
  /** Per entry: the 9 best paints. */
  best: Int32Array
}

// For every free pixel: the 9 best paints and their scores. Sets `current` to the best one.
export function rankCandidates(
  current: Int16Array,
  free: Uint8Array,
  wanted: Float32Array,
  lab: Lab[],
  settings: { lightnessWeight: number; chromaWeight: number; softColors: number },
): Candidates {
  const parameters = matchParameters(settings)
  const paints = Float64Array.from(lab.flat())
  const paintChroma = Float64Array.from(lab, chroma)
  let freeCount = 0
  for (let i = 0; i < free.length; i++) if (free[i]) freeCount++
  const entryOf = new Int32Array(free.length)
  return withKernels(({ kernels, put, room, get }) => {
    const chosen = put(current)
    const entries = room(entryOf)
    // room for one entry per free pixel; only the entries in use are copied out
    const scores = kernels.alloc(freeCount * lab.length * 8)
    const best = kernels.alloc(freeCount * 9 * 4)
    kernels.rank_candidates(
      put(parameters),
      chosen,
      put(free),
      put(wanted),
      free.length,
      put(paints),
      put(paintChroma),
      lab.length,
      entries,
      scores,
      best,
    )
    get(chosen, current)
    get(entries, entryOf)
    let used = 0
    for (let i = 0; i < free.length; i++) if (free[i]) used = Math.max(used, entryOf[i] + 1)
    return {
      entryOf,
      scores: get(scores, new Float64Array(used * lab.length)),
      best: get(best, new Int32Array(used * 9)),
    }
  })
}
