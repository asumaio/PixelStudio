/**
 * Edge-preserving abstraction: the domain transform recursive filter of Gastal and Oliveira
 * ("Domain Transform for Edge-Aware Image and Video Processing", SIGGRAPH 2011).
 * Grain and fabric melt into flat areas while real edges stay where they are.
 */

import { rgbToLab } from '../color/space'
import type { Pixels } from '../types'

export function abstractImage(
  data: Pixels,
  width: number,
  height: number,
  sigmaSpace: number,
  sigmaRange: number,
) {
  const count = width * height
  const lab = new Float32Array(count * 3)
  const values = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const colour = rgbToLab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])
    for (let c = 0; c < 3; c++) {
      lab[i * 3 + c] = colour[c]
      values[i * 3 + c] = data[i * 4 + c]
    }
  }

  // distance in the transformed domain between a pixel and the one before it
  const horizontal = new Float32Array(count)
  const vertical = new Float32Array(count)
  const step = sigmaSpace / sigmaRange
  for (let i = 0; i < count; i++) {
    if (i % width) horizontal[i] = 1 + step * change(lab, i, i - 1)
    if (i >= width) vertical[i] = 1 + step * change(lab, i, i - width)
  }

  const passes = 3
  const feedback = new Float32Array(count)
  for (let pass = 0; pass < passes; pass++) {
    const sigma =
      (sigmaSpace * Math.sqrt(3) * 2 ** (passes - pass - 1)) / Math.sqrt(4 ** passes - 1)
    const base = Math.exp(-Math.SQRT2 / sigma)
    for (const [distance, stride, length, lines, lineStride] of [
      [horizontal, 1, width, height, width],
      [vertical, width, height, width, 1],
    ] as [Float32Array, number, number, number, number][]) {
      for (let i = 0; i < count; i++) feedback[i] = base ** distance[i]
      for (let line = 0; line < lines; line++) {
        const start = line * lineStride
        for (let n = 1; n < length; n++) {
          const i = start + n * stride
          pull(values, i, i - stride, feedback[i])
        }
        for (let n = length - 2; n >= 0; n--) {
          const i = start + n * stride
          pull(values, i, i + stride, feedback[i + stride])
        }
      }
    }
  }

  const result = data.slice()
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < 3; c++) result[i * 4 + c] = Math.round(values[i * 3 + c])
  }
  return result
}

const change = (lab: Float32Array, i: number, j: number) =>
  Math.abs(lab[i * 3] - lab[j * 3]) +
  Math.abs(lab[i * 3 + 1] - lab[j * 3 + 1]) +
  Math.abs(lab[i * 3 + 2] - lab[j * 3 + 2])

function pull(values: Float32Array, i: number, j: number, amount: number) {
  for (let c = 0; c < 3; c++) {
    values[i * 3 + c] += amount * (values[j * 3 + c] - values[i * 3 + c])
  }
}
