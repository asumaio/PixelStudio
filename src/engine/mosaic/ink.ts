/** Separates the drawn lines (and letters) from the colours they enclose. */

import { filterImage } from '../parallel/pool'
import type { Pixels } from '../types'
import { labOfRgb } from './colour'

// darker than this may be a line
const INK_LIGHTNESS = 0.33
// ...if the surroundings are this much lighter, out of 255: a night sky fading to black has no lines
const INK_CONTRAST = 6

// Minimum (or maximum) over a square window, one direction at a time.
function spread(
  mask: Uint8Array,
  width: number,
  height: number,
  radius: number,
  pick: typeof Math.max,
) {
  let current = mask
  for (const [stepX, stepY] of [
    [1, 0],
    [0, 1],
  ]) {
    const next = new Uint8Array(current.length)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let value = current[y * width + x]
        for (let d = -radius; d <= radius; d++) {
          const nx = x + d * stepX
          const ny = y + d * stepY
          if (nx >= 0 && ny >= 0 && nx < width && ny < height) {
            value = pick(value, current[ny * width + nx])
          }
        }
        next[y * width + x] = value
      }
    }
    current = next
  }
  return current
}

// Dark pixels that are thin: a large dark area is a colour, not a line.
function findThinDark(pixels: Pixels, width: number, height: number, scale: number) {
  const dark = new Uint8Array(width * height)
  const light = new Uint8Array(width * height)
  const known = new Map<number, number>()
  for (let i = 0; i < dark.length; i++) {
    if (pixels[i * 4 + 3] < 128) continue
    const r = pixels[i * 4]
    const g = pixels[i * 4 + 1]
    const b = pixels[i * 4 + 2]
    const key = (r << 16) | (g << 8) | b
    let value = known.get(key)
    if (value === undefined) {
      value = Math.round(labOfRgb([r, g, b])[0] * 255)
      known.set(key, value)
    }
    light[i] = value
    dark[i] = value < INK_LIGHTNESS * 255 ? 1 : 0
  }
  const radius = Math.max(2, Math.ceil(1.5 * scale))
  const eroded = spread(dark, width, height, radius, Math.min)
  const wide = spread(eroded, width, height, radius + 1, Math.max)
  // the lightness the pixel would have if the thin dark shape were painted over
  const around = spread(
    spread(light, width, height, radius + 1, Math.max),
    width,
    height,
    radius + 1,
    Math.min,
  )
  return dark.map((value, i) => (value && !wide[i] && around[i] - light[i] > INK_CONTRAST ? 1 : 0))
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
