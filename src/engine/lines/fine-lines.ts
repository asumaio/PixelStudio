/** Detection of thin lines that smoothing would erase. */

import { rgbToLab } from '../color/space'
import type { Pixels } from '../types'

// Finds thin lines of the original that the cleanup would erase. Only long, continuous ones are kept.
// Returns the line mask, the lab colour of every final pixel and how deep each pixel sits in a line.
export function findFineLines(
  data: Pixels,
  width: number,
  height: number,
  scale: number,
  sensitivity: number,
) {
  const count = width * height
  const lab = new Float32Array(count * 3)
  const lightness = new Float32Array(count)
  const depth = new Float32Array(count)
  const visited = new Uint8Array(count)
  const mask = new Uint8Array(count)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0
      let g = 0
      let b = 0
      let n = 0
      for (let j = 0; j < scale; j++) {
        for (let i = 0; i < scale; i++) {
          const p = ((y * scale + j) * width * scale + x * scale + i) * 4
          if (data[p + 3] >= 128) {
            r += data[p]
            g += data[p + 1]
            b += data[p + 2]
            n++
          }
        }
      }
      const i = y * width + x
      if (n < (scale * scale) / 2) {
        lightness[i] = -1
        continue
      }
      const color = rgbToLab(r / n, g / n, b / n)
      lab.set(color, i * 3)
      lightness[i] = color[0]
    }
  }

  // bottom of a valley: darker than both sides
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const i = y * width + x
      if (lightness[i] < 0) continue
      for (const offset of [1, width, width + 1, width - 1]) {
        const sideA = Math.max(lightness[i - offset], lightness[i - 2 * offset])
        const sideB = Math.max(lightness[i + offset], lightness[i + 2 * offset])
        const drop = Math.min(sideA, sideB) - lightness[i]
        if (
          lightness[i] <= lightness[i - offset] &&
          lightness[i] < lightness[i + offset] &&
          drop > depth[i] &&
          Math.abs(sideA - sideB) < 0.25
        ) {
          depth[i] = drop
        }
      }
    }
  }

  // keep long lines: they start at a deep pixel and may continue through shallower ones
  const weak = 0.028 / sensitivity
  const strong = 0.055 / sensitivity
  const minLength = Math.max(6, Math.round(Math.min(width, height) * 0.025))
  for (let seed = 0; seed < count; seed++) {
    if (visited[seed] || depth[seed] < strong) continue
    const line = [seed]
    visited[seed] = 1
    let left = width
    let right = 0
    let top = height
    let bottom = 0
    for (let next = 0; next < line.length; next++) {
      const i = line[next]
      const x = i % width
      const y = (i / width) | 0
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
      for (const offset of [1, -1, width, -width, width + 1, width - 1, 1 - width, -width - 1]) {
        if (!visited[i + offset] && depth[i + offset] > weak) {
          visited[i + offset] = 1
          line.push(i + offset)
        }
      }
    }
    const length = Math.max(right - left, bottom - top) + 1
    if (length >= minLength) for (const i of line) mask[i] = 1
  }

  // a line is 1 pixel wide: remove L corners
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      if (!mask[i]) continue
      const left = mask[i - 1]
      const right = mask[i + 1]
      const up = mask[i - width]
      const down = mask[i + width]
      const diagonal = i + (left ? 1 : -1) + (up ? width : -width)
      if (left + right === 1 && up + down === 1 && !mask[diagonal]) mask[i] = 0
    }
  }
  if (scale === 1) keepOwnDarkness(mask, lab, depth)
  return { mask, lab, depth }
}

// The lines are painted darker than they look (see drawFineLines in ../pipeline/lines.ts), which
// makes up for the blur of shrinking. At the true size there is no blur, and the extra darkening
// turns soft lines into black scribbles. Raising the colour and lowering the depth keeps the level
// of the surroundings (lab + depth) and asks for the line's own colour (lab - 0.7 * depth).
function keepOwnDarkness(mask: Uint8Array, lab: Float32Array, depth: Float32Array) {
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    lab[i * 3] += (0.7 * depth[i]) / 1.7
    depth[i] /= 1.7
  }
}
