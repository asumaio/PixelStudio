/** Opening of the shadows of dark images. */

import { lumaAt } from '../grid'
import type { Pixels } from '../types'

// Dark images with detail: opens the shadows and boosts their hue,
// so shapes can be read with the few dark palette colours.
export function liftShadows(data: Pixels, width: number, height: number, strength: number) {
  const darkLimit = 70
  const luma = (p: number) => lumaAt(data, p)
  const step = Math.max(2, Math.round(width / 200))
  let dark = 0
  let detailed = 0
  let sampled = 0
  for (let y = step; y < height - step; y += step) {
    for (let x = step; x < width - step; x += step) {
      const p = (y * width + x) * 4
      const l = luma(p)
      if (data[p + 3] < 128) continue
      sampled++
      if (l > darkLimit) continue
      dark++
      const across = Math.abs(l - luma(p + step * 4))
      const down = Math.abs(l - luma(p + step * width * 4))
      if (Math.max(across, down) > 3.5) detailed++
    }
  }
  const amount =
    strength *
    Math.min(1, Math.max(0, dark / sampled - 0.25) * 2) *
    Math.min(1, Math.max(0, detailed / Math.max(1, dark) - 0.12) * 3)
  if (amount < 0.05) return

  const gain = new Float32Array(256).map((_, l) =>
    l >= 140 ? 1 : 1 + amount * 1.1 * Math.min(1, l / 18) * (1 - l / 140) ** 2,
  )
  for (let p = 0; p < data.length; p += 4) {
    const l = luma(p)
    const g = gain[l | 0]
    if (g === 1) continue
    const saturation = 1 + amount * 0.35 * (1 - l / 140)
    for (let c = 0; c < 3; c++) {
      data[p + c] = Math.max(0, Math.min(255, l * g + (data[p + c] - l) * g * saturation))
    }
  }
}
