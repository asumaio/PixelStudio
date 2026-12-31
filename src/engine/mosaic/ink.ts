/** Separates the drawn lines (and letters) from the colours they enclose. */

import { filterImage } from '../parallel/pool'
import type { Pixels } from '../types'
import { labOfRgb } from './colour'

// darker than this may be a line
const INK_LIGHTNESS = 0.33

// Minimum or maximum of a 0/1 mask over a square window, one direction at a time. Counting the ones
// inside the window as it slides gives both, whatever the radius.
function spread(mask: Uint8Array, width: number, height: number, radius: number, grow: boolean) {
  let current = mask
  for (const [step, length, lineStep, lines] of [
    [1, width, width, height],
    [width, height, 1, width],
  ]) {
    const next = new Uint8Array(current.length)
    for (let line = 0; line < lines; line++) {
      const start = line * lineStep
      let ones = 0
      let inside = 0
      for (let q = 0; q < Math.min(radius, length); q++) {
        ones += current[start + q * step]
        inside++
      }
      for (let q = 0; q < length; q++) {
        if (q + radius < length) {
          ones += current[start + (q + radius) * step]
          inside++
        }
        if (q > radius) {
          ones -= current[start + (q - radius - 1) * step]
          inside--
        }
        next[start + q * step] = (grow ? ones > 0 : ones === inside) ? 1 : 0
      }
    }
    current = next
  }
  return current
}

// Dark pixels that are thin: a large dark area is a colour, not a line.
function findThinDark(pixels: Pixels, width: number, height: number, scale: number) {
  const dark = new Uint8Array(width * height)
  const known = new Map<number, number>()
  // neighbouring pixels very often have the same colour: no need to look it up again
  let lastKey = -1
  let lastValue = 0
  for (let i = 0; i < dark.length; i++) {
    if (pixels[i * 4 + 3] < 128) continue
    const r = pixels[i * 4]
    const g = pixels[i * 4 + 1]
    const b = pixels[i * 4 + 2]
    const key = (r << 16) | (g << 8) | b
    if (key !== lastKey) {
      let value = known.get(key)
      if (value === undefined) {
        value = labOfRgb([r, g, b])[0] < INK_LIGHTNESS ? 1 : 0
        known.set(key, value)
      }
      lastKey = key
      lastValue = value
    }
    dark[i] = lastValue
  }
  const radius = Math.max(2, Math.ceil(1.5 * scale))
  const eroded = spread(dark, width, height, radius, false)
  const wide = spread(eroded, width, height, radius + 1, true)
  return dark.map((value, i) => (value && !wide[i] ? 1 : 0))
}

// For every pixel of the result: is it a line, and which colour is it when the lines are left out?
export async function separateInk(pixels: Pixels, width: number, height: number, scale: number) {
  const large = { width: width * scale, height: height * scale }
  const thin = findThinDark(pixels, large.width, large.height, scale)
  const downscale = (data: Pixels) =>
    scale > 1 ? filterImage<Pixels>({ filter: 'downscale', data, width, height, scale }) : data

  const source = await downscale(pixels.slice())
  const withoutLines = pixels.slice()
  for (let i = 0; i < thin.length; i++) if (thin[i]) withoutLines[i * 4 + 3] = 0
  const fill = await downscale(withoutLines)

  // share of each final pixel covered by line
  const coverage = new Float32Array(width * height)
  for (let i = 0; i < thin.length; i++) {
    if (!thin[i]) continue
    const x = ((i % large.width) / scale) | 0
    const y = (((i / large.width) | 0) / scale) | 0
    coverage[y * width + x] += 1 / (scale * scale)
  }

  const ink = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const own = coverage[i]
      // the middle of a stroke thinner than one pixel: more covered than both sides
      const ridge = (step: number, inside: boolean) =>
        inside &&
        own >= coverage[i - step] &&
        own >= coverage[i + step] &&
        own > Math.min(coverage[i - step], coverage[i + step])
      const isRidge = ridge(1, x > 0 && x < width - 1) || ridge(width, y > 0 && y < height - 1)
      if (own > 0.17 || (own > 0.08 && isRidge)) ink[i] = 1
      // a pixel that is nearly all line has no colour of its own
      if (fill[i * 4 + 3] === 0) fill.set(source.subarray(i * 4, i * 4 + 4), i * 4)
    }
  }
  return { ink, fill, source }
}
