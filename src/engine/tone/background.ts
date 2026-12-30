/** Single-colour background. */

import { chroma, rgbToLab } from '../color/space'
import { floodRegion } from '../grid'
import type { Pixels } from '../types'

// Tone corrections applied to the source pixels before conversion. All of them edit `data` in place.
// Gives the background connected to the edges a single colour (no more patches on gradients).
// Returns false when the image has no such background and was left as it is.
export function flattenBackground(data: Pixels, width: number, height: number) {
  const count = width * height
  const border = []
  for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x)
  for (let y = 1; y < height - 1; y++) border.push(y * width, y * width + width - 1)

  const median = (channel: number) => {
    const values = border.map((i) => data[i * 4 + channel]).sort((a, b) => a - b)
    return values[values.length >> 1]
  }
  const background = [median(0), median(1), median(2)]
  const backgroundLab = rgbToLab(background[0], background[1], background[2])
  const looksLikeBackground = (i: number) => {
    if (data[i * 4 + 3] < 128) return false
    const lab = rgbToLab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])
    const own = chroma(lab)
    const reference = chroma(backgroundLab)
    const abDistance = (lab[1] - backgroundLab[1]) ** 2 + (lab[2] - backgroundLab[2]) ** 2
    const saturationGap = Math.abs(own - reference)
    const hueGap = Math.sqrt(Math.max(0, abDistance - saturationGap * saturationGap))
    return (
      Math.abs(lab[0] - backgroundLab[0]) < 0.085 &&
      (reference > 0.03 ? hueGap < 0.02 && saturationGap < 0.045 : abDistance < 0.0004)
    )
  }
  const paint = (i: number) => {
    data[i * 4] = background[0]
    data[i * 4 + 1] = background[1]
    data[i * 4 + 2] = background[2]
  }

  if (border.filter(looksLikeBackground).length < border.length * 0.75) return false

  // foliage, textured sky...: leave them alone
  let rough = 0
  let checked = 0
  for (const i of border) {
    const x = i % width
    if (x < width - 2 && i + 2 * width < count && looksLikeBackground(i)) {
      const p = i * 4
      const right = p + 8
      const below = p + 8 * width
      const change = (q: number) =>
        Math.abs(data[p] - data[q]) +
        Math.abs(data[p + 1] - data[q + 1]) +
        Math.abs(data[p + 2] - data[q + 2])
      checked++
      if (change(right) > 14 || change(below) > 14) rough++
    }
  }
  if (rough > checked * 0.25) return false

  // flood from the edges
  const visited = new Uint8Array(count)
  const stack = []
  const visit = (i: number) => {
    if (!visited[i] && looksLikeBackground(i)) {
      visited[i] = 1
      stack.push(i)
    }
  }
  border.forEach(visit)
  while (stack.length) {
    const i = stack.pop()
    paint(i)
    if (i % width) visit(i - 1)
    if (i % width < width - 1) visit(i + 1)
    if (i >= width) visit(i - width)
    if (i < width * (height - 1)) visit(i + width)
  }
  let reached = 0
  for (const v of visited) reached += v
  if (reached < count * 0.08) return false // no real background: leave the rest alone

  // enclosed pockets of the same colour
  for (let seed = 0; seed < count; seed++) {
    if (visited[seed] || !looksLikeBackground(seed)) continue
    const pocket = floodRegion(seed, visited, width, count, looksLikeBackground)
    if (pocket.length > count * 0.00008) pocket.forEach(paint)
  }
  return true
}
