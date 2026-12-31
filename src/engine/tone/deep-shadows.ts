/** Local contrast for near-black areas. */

import { lumaAt } from '../grid'
import { TUNING } from '../tuning'
import type { Pixels } from '../types'

// box blur of a single-channel image, one horizontal and one vertical pass
export function boxBlur(values, width: number, height: number, radius: number) {
  let current = values
  for (const [step, length, lineStep, lines] of [
    [1, width, width, height],
    [width, height, 1, width],
  ]) {
    const blurred = new Float32Array(width * height)
    for (let line = 0; line < lines; line++) {
      const at = (q: number) => line * lineStep + Math.max(0, Math.min(length - 1, q)) * step
      let sum = 0
      for (let q = -radius; q <= radius; q++) sum += current[at(q)]
      for (let q = 0; q < length; q++) {
        blurred[at(q)] = sum / (2 * radius + 1)
        sum += current[at(q + radius + 1)] - current[at(q - radius)]
      }
    }
    current = blurred
  }
  return current
}

// Near-black areas with drawing in them: opens the lit side of each local detail,
// so leaves and folds don't merge into one blob.
export function enhanceDeepShadows(data: Pixels, width: number, height: number) {
  const {
    deepDetailBase: base,
    deepDetailStrength: strength,
    deepDetailColorBoost: colorBoost,
    deepDetailContrast: contrast,
    deepDetailMaxLift: maxLift,
  } = TUNING.shadows
  const count = width * height
  const luma = new Float32Array(count)
  const radius = Math.max(3, Math.round(Math.min(width, height) * 0.03))
  for (let i = 0; i < count; i++) luma[i] = lumaAt(data, i * 4)

  let nightPixels = 0
  for (let i = 0; i < count; i++) if (luma[i] < 62) nightPixels++
  // night scenes push the rule further
  const limit = 48 + 14 * Math.min(1, Math.max(0, (nightPixels / count - 0.4) * 5))

  const capped = luma.map((v) => Math.min(v, limit + 20))
  const mean = boxBlur(capped, width, height, radius)
  const deviation = boxBlur(
    capped.map((v, i) => Math.abs(v - mean[i])),
    width,
    height,
    radius,
  )
  const smooth = boxBlur(luma, width, height, Math.max(1, Math.round(width / 1000)))

  // a single calm dark tone filling the image is the background:
  // keep it whole, with no halos around strokes
  const histogram = new Float64Array(256)
  for (let i = 0; i < count; i++) {
    if (
      i % width &&
      i >= width &&
      Math.abs(smooth[i] - smooth[i - 1]) < 2.5 &&
      Math.abs(smooth[i] - smooth[i - width]) < 2.5
    ) {
      histogram[Math.min(255, smooth[i] | 0)]++
    }
  }
  let backgroundTone = -99
  let most = 0
  for (let tone = 6; tone < limit; tone++) {
    let pixels = 0
    for (let near = tone - 6; near <= tone + 6; near++) pixels += histogram[near]
    if (pixels > most) {
      most = pixels
      backgroundTone = tone
    }
  }
  if (most < count * 0.52) backgroundTone = -99

  for (let i = 0; i < count; i++) {
    const around = mean[i]
    const l = luma[i]
    if (around > limit || l > limit + 20 || Math.abs(smooth[i] - backgroundTone) < 10) continue
    const amount =
      strength *
      Math.min(1, (limit - around) / 25) *
      Math.min(1, (limit + 20 - l) / 25) *
      Math.min(1, Math.max(0, (deviation[i] - 1.6) / 2.5))
    if (amount <= 0) continue

    const relative = (smooth[i] - around) / Math.max(3, deviation[i])
    const p = i * 4
    const colorfulness = Math.min(
      1,
      (Math.max(data[p], data[p + 1], data[p + 2]) - Math.min(data[p], data[p + 1], data[p + 2])) /
        45,
    )
    // a black coat or night sky has no hue to reveal: it stays black around its lit folds
    const floor = around + (base - around) * Math.min(1, colorfulness * 3)
    const goal = l + amount * (floor + colorBoost * colorfulness + relative * contrast - l)
    // only ever opens: pushing darker turned thin structures and dark folds into black blobs
    // ...and by little, so that the darkest strokes stay dark and no bright halo grows around them
    const target = Math.max(l, Math.min(goal, l + maxLift))
    const gain = l > 0.5 ? target / l : 1
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.min(255, data[i * 4 + c] * gain)
  }
}
