/** Local contrast for dim textures the palette would otherwise flatten into one paint. */

import { lumaAt } from '../grid'
import { boxBlur } from '../tone/deep-shadows'
import { TUNING } from '../tuning'
import type { Pixels } from '../types'

const ramp = (value: number, from: number, to: number) =>
  Math.max(0, Math.min(1, (value - from) / (to - from)))

// The darker paints are far apart, so an artist exaggerates the light and dark of a dim texture
// (threads, fur, fabric). Calm surfaces, strong edges and bright areas stay as they are.
export function boostDimTexture(data: Pixels, width: number, height: number) {
  const { radius, strength, limit, darkening } = TUNING.clarity
  const count = width * height
  const luma = new Float32Array(count)
  for (let i = 0; i < count; i++) luma[i] = lumaAt(data, i * 4)
  const means = boxBlur(luma, width, height, radius)
  const squares = boxBlur(
    luma.map((v) => v * v),
    width,
    height,
    radius,
  )

  const result = data.slice()
  for (let i = 0; i < count; i++) {
    if (data[i * 4 + 3] < 128) continue
    const mean = means[i]
    const deviation = Math.sqrt(Math.max(0, squares[i] - mean * mean))
    const amount =
      strength *
      ramp(mean, 35, 55) *
      ramp(mean, 125, 90) *
      ramp(deviation, 2, 5) *
      ramp(deviation, 24, 14)
    if (amount <= 0) continue
    // mostly towards the light: below a dim texture there is only black, which clots
    const step = (luma[i] - mean) * amount
    const change = step > 0 ? Math.min(limit, step) : Math.max(-limit, step) * darkening
    // scaled, not shifted: shifting would make the darker pixels more colourful
    const gain = luma[i] > 0.5 ? Math.max(0, luma[i] + change) / luma[i] : 1
    for (let c = 0; c < 3; c++) result[i * 4 + c] = data[i * 4 + c] * gain
  }
  return result
}
