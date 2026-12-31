/** Detail pass over the artist shading. */

import { createColorMatcher } from '../color/matcher'
import { rgbToLab } from '../color/space'
import { TUNING } from '../tuning'
import type { EngineOptions, Lab, Shading } from '../types'
import { optimise } from './optimise'
import {
  boostShadowContrast,
  keepBackground,
  keepGoodPatterns,
  limitHalos,
  measureTexture,
  rankCandidates,
} from './prepare'

// Detail pass over artist shading: each busy pixel picks a colour faithful to the original,
// zone averages still match the image and neighbours group together.

// is this pixel a dot of the second colour, for a pattern of `level` eighths?
const isDot = (x: number, y: number, level: number) =>
  level === 2 ? !(x % 2 || y % 2) : level === 4 ? !((x + y) % 2) : !(x % 2 && !(y % 2))

// `target` is the image to imitate (sharpened) and `plain` the same without sharpening.
// Updates `shading` in place and returns it.
export function refineDetail(
  target,
  plain,
  shading: Shading,
  protect: Uint8Array,
  lab: Lab[],
  options: EngineOptions,
  width: number,
  height: number,
  createMatcher = createColorMatcher,
) {
  const t = TUNING.detail
  const count = width * height
  const image = { width, height, count }
  const match = createMatcher(options)
  const wanted = new Float32Array(count * 3)
  const active = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    if (target[i * 4 + 3] >= 128 && shading.primary[i] >= 0) {
      wanted.set(rgbToLab(target[i * 4], target[i * 4 + 1], target[i * 4 + 2]), i * 3)
      active[i] = 1
    }
  }
  const texture = measureTexture(wanted, active, image)
  boostShadowContrast(wanted, plain, active, image)
  const chromaCap = limitHalos(wanted, active, image)

  // the colour each pixel shows now, and which pixels may change
  const current = new Int16Array(count).fill(-1)
  const free = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    if (!active[i]) continue
    const x = i % width
    const y = (i / width) | 0
    current[i] =
      shading.secondary[i] >= 0 && isDot(x, y, shading.level[i])
        ? shading.secondary[i]
        : shading.primary[i]
    const darkness =
      t.darkTextureBoost *
      Math.max(0, Math.min(1, (0.42 - wanted[i * 3]) / 0.14)) *
      Math.min(1, Math.hypot(wanted[i * 3 + 1], wanted[i * 3 + 2]) / 0.014)
    const threshold = t.textureThreshold * (1 - 0.75 * Math.min(1, darkness))
    if (!protect?.[i] && texture[i] > threshold) free[i] = 1
  }
  keepGoodPatterns(free, shading, wanted, texture, plain, active)
  keepBackground(free, current, shading, wanted, active, lab.length)

  const candidates = rankCandidates(current, free, wanted, lab, match)
  optimise(current, free, candidates, wanted, active, chromaCap, lab, image)

  for (let i = 0; i < count; i++) {
    if (free[i]) {
      shading.primary[i] = current[i]
      shading.secondary[i] = -1
      shading.level[i] = 0
    }
  }
  return shading
}
