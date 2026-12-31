/** Reading the main colours of flat art. */

import { labDistance, rgbToLab } from '../color/space'
import type { ColorMatch, Lab, Pixels } from '../types'

// Conversion of flags and logos: a few flat colours, no filters at all.
// The image is `scale` times larger than the result; each final pixel is one block of it.

// colour quantised to 6 bits per channel, used as a cache key
const colorKey = (data: Pixels, p: number) =>
  ((data[p] >> 2) << 12) | ((data[p + 1] >> 2) << 6) | (data[p + 2] >> 2)

// index of the palette colour that best replaces `wanted`
export const nearestPaint = (wanted: Lab, lab: Lab[], match: ColorMatch) =>
  lab.reduce(
    (best: number, paint, k) => (match(wanted, paint) < match(wanted, lab[best]) ? k : best),
    0,
  )

// The main colours of the image, ignoring the rare blends along anti-aliased edges.
export function findMainColors(data: Pixels, bigWidth: number) {
  const bins = new Map()
  let total = 0
  const row = bigWidth * 4
  const same = (p: number, q: number) =>
    Math.abs(data[p] - data[q]) +
      Math.abs(data[p + 1] - data[q + 1]) +
      Math.abs(data[p + 2] - data[q + 2]) <
    12
  // only pixels identical to their four neighbours count
  for (let p = 0; p < data.length; p += 4) {
    if (
      data[p + 3] < 128 ||
      p < row ||
      p >= data.length - row ||
      !(same(p, p - 4) && same(p, p + 4) && same(p, p - row) && same(p, p + row))
    ) {
      continue
    }
    const key = ((data[p] >> 3) << 10) | ((data[p + 1] >> 3) << 5) | (data[p + 2] >> 3)
    let bin = bins.get(key)
    if (!bin) bins.set(key, (bin = [0, 0, 0, 0]))
    bin[0]++
    bin[1] += data[p]
    bin[2] += data[p + 1]
    bin[3] += data[p + 2]
    total++
  }

  const colors = []
  for (const [n, r, g, b] of [...bins.values()].sort((a, b) => b[0] - a[0])) {
    if (n < Math.max(6, total * 0.00004) || colors.length >= 64) break
    const lab = rgbToLab(r / n, g / n, b / n)
    if (colors.every((c) => labDistance(c.lab, lab) > 0.004)) {
      colors.push({ lab, n, rgb: [r / n, g / n, b / n] })
    }
  }
  return { colors, total }
}

// Labels every pixel with its closest main colour.
// `pure` keeps the label only where the pixel really is that colour.
export function labelPixels(data: Pixels, count: number, colors: any[]) {
  const keys = 1 << 18
  // per colour key, worked out the first time it is seen
  const nearest = new Int16Array(keys).fill(-1)
  const near = new Uint8Array(keys)
  const labByKey: Lab[] = new Array(keys)
  const labels = new Int16Array(count).fill(-1)
  const pure = new Int16Array(count).fill(-1)
  for (let i = 0; i < count; i++) {
    const p = i * 4
    if (data[p + 3] < 128) continue
    const key = colorKey(data, p)
    let best = nearest[key]
    if (best < 0) {
      const lab = rgbToLab(data[p], data[p + 1], data[p + 2])
      best = 0
      let bestDistance = colors.length ? labDistance(colors[0].lab, lab) : 0
      for (let j = 1; j < colors.length; j++) {
        const distance = labDistance(colors[j].lab, lab)
        if (distance < bestDistance) {
          bestDistance = distance
          best = j
        }
      }
      nearest[key] = best
      labByKey[key] = lab
      near[key] = labDistance(lab, colors[best].lab) < 0.002 ? 1 : 0
    }
    labels[i] = best
    if (near[key]) pure[i] = best
  }
  const labOfPixel = (i: number) => labByKey[colorKey(data, i * 4)]
  return { labels, pure, labOfPixel }
}
