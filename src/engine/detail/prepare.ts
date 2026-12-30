/** Analysis of the original before the per-pixel pass. */

import { rgbToLab } from '../color/space'
import { TUNING } from '../tuning'
import type { ColorMatch, Lab, Shading } from '../types'

// how much lightness and colour move within a 2 pixel radius
export function measureTexture(
  wanted: Float32Array,
  active,
  { width, height, count }: { width: number; height: number; count: number },
) {
  const texture = new Float32Array(count)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      if (!active[i]) continue
      let n = 0
      const sum = [0, 0, 0]
      let squares = 0
      for (let j = Math.max(0, y - 2); j <= Math.min(height - 1, y + 2); j++) {
        for (let q = Math.max(0, x - 2); q <= Math.min(width - 1, x + 2); q++) {
          const p = j * width + q
          if (!active[p]) continue
          n++
          for (let c = 0; c < 3; c++) {
            const v = wanted[p * 3 + c]
            sum[c] += v
            squares += v * v * (c ? 3 : 1)
          }
        }
      }
      const meanSquared = (sum[0] * sum[0] + 3 * sum[1] * sum[1] + 3 * sum[2] * sum[2]) / (n * n)
      texture[i] = Math.sqrt(Math.max(0, squares / n - meanSquared))
    }
  }
  return texture
}

// sharpens `wanted` and gives dark greens and browns more contrast and colour,
// like picking two neighbouring paints by hand
export function boostShadowContrast(
  wanted: Float32Array,
  plain,
  active,
  { width, height, count }: { width: number; height: number; count: number },
) {
  const t = TUNING.detail
  const smooth = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    if (active[i]) {
      smooth.set(rgbToLab(plain[i * 4], plain[i * 4 + 1], plain[i * 4 + 2]), i * 3)
    }
  }
  const unsharpened = smooth.slice()
  // sharpening without halos: never beyond the lightness range of the neighbours
  for (let i = 0; i < count; i++) {
    if (!active[i]) continue
    const x = i % width
    const y = (i / width) | 0
    let low = 9
    let high = -9
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= width || ny >= height || !active[ny * width + nx]) continue
        const v = unsharpened[(ny * width + nx) * 3]
        if (v < low) low = v
        if (v > high) high = v
      }
    }
    const boosted = unsharpened[i * 3] + (wanted[i * 3] - unsharpened[i * 3]) * t.edgeSharpening
    smooth[i * 3] = Math.max(low, Math.min(high, boosted))
  }

  for (let i = 0; i < count; i++) {
    if (!active[i]) continue
    const p = i * 3
    const colorfulness = Math.hypot(smooth[p + 1], smooth[p + 2])
    const darkness =
      Math.max(0, Math.min(1, (0.42 - smooth[p]) / 0.14)) *
      Math.max(0, Math.min(1, (colorfulness - t.shadowContrastFloor) / 0.01))
    if (!darkness) continue
    // difference to the surroundings, weighted by distance
    const x = i % width
    const y = (i / width) | 0
    let total = 0
    let difference = 0
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const weight = 17 - dy * dy - dx * dx
        const nx = x + dx
        const ny = y + dy
        if (weight <= 0 || nx < 0 || ny < 0 || nx >= width || ny >= height) continue
        const u = ny * width + nx
        if (active[u]) {
          total += weight
          difference += weight * Math.max(-0.05, Math.min(0.05, smooth[u * 3] - smooth[p]))
        }
      }
    }
    // small differences are ignored, more so when the pixel is darker than its surroundings
    const ignored = difference > 0 ? t.contrastDeadZone * 1.8 : t.contrastDeadZone
    const change = Math.max(
      -0.16,
      Math.min(
        0.2,
        -Math.sign(difference) *
          Math.max(0, Math.abs(difference / total) - ignored) *
          t.localContrast *
          darkness,
      ),
    )
    wanted[p] = smooth[p] + change
    const greenish = smooth[p + 1] < 0.004 && smooth[p + 2] > 0.003
    const colorBoost = 1 + t.shadowColorBoost * darkness * (greenish ? 1 : 0)
    wanted[p + 1] *= colorBoost
    wanted[p + 2] *= colorBoost
  }
}

// next to a strong edge, the darker pixel may not use a paint much more colourful than its surroundings
export function limitHalos(
  wanted: Float32Array,
  active,
  { width, height, count }: { width: number; height: number; count: number },
) {
  const cap = new Float32Array(count).fill(9)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      if (!active[i]) continue
      let low = 9
      let high = -9
      let maxChroma = 0
      for (let j = Math.max(0, y - 2); j <= Math.min(height - 1, y + 2); j++) {
        for (let q = Math.max(0, x - 2); q <= Math.min(width - 1, x + 2); q++) {
          const p = (j * width + q) * 3
          if (!active[j * width + q]) continue
          const l = wanted[p]
          if (l < low) low = l
          if (l > high) high = l
          const v = Math.hypot(wanted[p + 1], wanted[p + 2])
          if (v > maxChroma) maxChroma = v
        }
      }
      if (high - low > 0.13 && wanted[i * 3] < high - 0.04) cap[i] = maxChroma * 1.3 + 0.012
    }
  }
  return cap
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

// For every free pixel: the 9 best paints and their scores. Sets `current` to the best one.
export function rankCandidates(current, free, wanted: Float32Array, lab: Lab[], match: ColorMatch) {
  const cache = new Map()
  const candidates = new Array(free.length)
  for (let i = 0; i < free.length; i++) {
    if (!free[i]) continue
    const key =
      Math.round(wanted[i * 3] * 160) * 65536 +
      Math.round((wanted[i * 3 + 1] + 0.5) * 200) * 256 +
      Math.round((wanted[i * 3 + 2] + 0.5) * 200)
    let entry = cache.get(key)
    if (!entry) {
      const c = [wanted[i * 3], wanted[i * 3 + 1], wanted[i * 3 + 2]]
      const scores = lab.map((l) => match(c, l))
      const best = scores
        .map((_v: number, j: number) => j)
        .sort((a: number, b: number) => scores[a] - scores[b])
        .slice(0, 9)
      cache.set(key, (entry = { best, scores }))
    }
    candidates[i] = entry
    current[i] = entry.best[0]
  }
  return candidates
}
