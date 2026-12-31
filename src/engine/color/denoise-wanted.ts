/** Calming grain before colours are chosen. */

import { TUNING } from '../tuning'
import type { Pixels } from '../types'
import { rgbToLab } from './space'

const RADIUS = 2

// Grain that sits between two paints flips from one to the other and leaves speckles. Each pixel
// is averaged with the neighbours that look nearly the same (a bilateral filter in OKLab), so flat
// surfaces get one colour or one regular pattern, while edges and fine details are untouched.
export function denoiseWanted(data: Pixels, width: number, height: number) {
  const count = width * height
  const lab = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    lab.set(rgbToLab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]), i * 3)
  }
  const near = []
  for (let dy = -RADIUS; dy <= RADIUS; dy++) {
    for (let dx = -RADIUS; dx <= RADIUS; dx++) {
      near.push({ dx, dy, weight: Math.exp(-(dx * dx + dy * dy) / (2 * RADIUS * RADIUS)) })
    }
  }
  // likeness by squared colour distance, looked up instead of computed for every pair
  const spread = 2 * TUNING.perceptual.grain ** 2
  const steps = 64
  const likeness = Float32Array.from({ length: steps * 8 }, (_, i) => Math.exp(-i / steps))

  const result = data.slice()
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      if (data[i * 4 + 3] < 128) continue
      let total = 0
      let r = 0
      let g = 0
      let b = 0
      for (const { dx, dy, weight } of near) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
        const j = ny * width + nx
        if (data[j * 4 + 3] < 128) continue
        const distance =
          (lab[i * 3] - lab[j * 3]) ** 2 +
          (lab[i * 3 + 1] - lab[j * 3 + 1]) ** 2 +
          (lab[i * 3 + 2] - lab[j * 3 + 2]) ** 2
        const slot = ((distance / spread) * steps) | 0
        if (slot >= likeness.length) continue
        const share = weight * likeness[slot]
        total += share
        r += share * data[j * 4]
        g += share * data[j * 4 + 1]
        b += share * data[j * 4 + 2]
      }
      result[i * 4] = r / total
      result[i * 4 + 1] = g / total
      result[i * 4 + 2] = b / total
    }
  }
  return result
}
