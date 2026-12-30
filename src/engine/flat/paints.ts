/** Choice of the paint of each flat colour and block. */

import { chroma, labDistance, rgbToLab } from '../color/space'
import { TUNING } from '../tuning'
import type { ColorMatch, Lab } from '../types'
import { nearestPaint } from './sample'

// Two different colours that touch must not be painted the same: the smaller one moves to another paint.
export function separateLookalikes(image, lab: Lab[], match: ColorMatch, paints) {
  const { scale, bigWidth, bigHeight, colors, pure } = image
  const { distinctColors, replacementLimit } = TUNING.flat
  const n = colors.length
  const contact = new Uint32Array(n * n)
  const size = new Uint32Array(n)
  const solid = new Uint32Array(n)
  const gap = scale * 2
  const far = gap * 2
  const step = Math.max(1, scale >> 1)

  // sample sizes, solid interiors and which colours touch
  for (let y = 0; y < bigHeight; y += step) {
    for (let x = 0; x < bigWidth - gap - 1; x += step) {
      const a = pure[y * bigWidth + x]
      if (a < 0) continue
      size[a]++
      if (
        x >= far &&
        x + far < bigWidth &&
        y >= far &&
        y + far < bigHeight &&
        pure[y * bigWidth + x - far] === a &&
        pure[y * bigWidth + x + far] === a &&
        pure[(y - far) * bigWidth + x] === a &&
        pure[(y + far) * bigWidth + x] === a
      ) {
        solid[a]++
      }
      const right = y * bigWidth + x + gap
      const below = y + gap < bigHeight ? (y + gap) * bigWidth + x : -1
      for (const u of [right, below]) {
        const b = u < 0 ? -1 : pure[u]
        if (b >= 0 && b !== a) {
          contact[a * n + b]++
          contact[b * n + a]++
        }
      }
    }
  }

  let total = 0
  for (const s of size) total += s
  const bySize = colors
    .map((_c: number, k: number) => k)
    .sort((a: number, b: number) => size[b] - size[a])
  for (let i = 1; i < n; i++) {
    const k = bySize[i]
    if (size[k] < total * 0.004) break
    if (solid[k] < size[k] * 0.35) continue
    const bigger = bySize
      .slice(0, i)
      .filter((q: number) => contact[k * n + q] > Math.sqrt(size[k]) * 0.5)
    const clash = bigger.find(
      (q: number) =>
        paints[q] === paints[k] && labDistance(colors[q].lab, colors[k].lab) > distinctColors,
    )
    if (clash === undefined) continue

    const direction = Math.sign(colors[k].lab[0] - colors[clash].lab[0])
    let best = -1
    let bestScore = replacementLimit
    for (let c = 0; c < lab.length; c++) {
      // the new paint keeps the lightness order and isn't used by a touching colour
      if (
        (lab[c][0] - lab[paints[clash]][0]) * direction < 0.05 ||
        bigger.some((q: number) => paints[q] === c)
      ) {
        continue
      }
      const extraChroma = Math.max(0, chroma(lab[c]) - chroma(colors[k].lab) - 0.02)
      const score = match(colors[k].lab, lab[c]) + extraChroma
      if (score < bestScore) {
        bestScore = score
        best = c
      }
    }
    if (best >= 0) paints[k] = best
  }
}

// Each final pixel takes the majority colour of its block; rare colours get a small bonus.
export function pickBlockColors(image, paints, specks, lab: Lab[], match: ColorMatch) {
  const { data, width, height, scale, bigWidth, colors, total, labels } = image
  const weight = colors.map((c) => (c.n / total) ** -0.15)
  const votes = new Float32Array(colors.length + 1)
  const indices = new Int16Array(width * height).fill(-1)
  const present = []
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let empty = 0
      let best = -1
      let sum = 0
      present.length = 0
      for (let j = 0; j < scale; j++) {
        for (let i = 0; i < scale; i++) {
          const label = labels[(y * scale + j) * bigWidth + x * scale + i]
          if (label < 0) {
            empty++
            continue
          }
          if (!votes[label]) present.push(label)
          votes[label] += weight[label]
        }
      }
      for (const label of present) if (best < 0 || votes[label] > votes[best]) best = label
      for (const label of present) sum += votes[label]
      const noMajority = best >= 0 && votes[best] < sum * 0.42
      for (const label of present) votes[label] = 0
      if (best < 0 || empty > (scale * scale) / 2) continue

      const pixel = y * width + x
      indices[pixel] = paints[best]
      if (specks.has(pixel)) {
        indices[pixel] = paints[specks.get(pixel)]
        continue
      }
      if (!noMajority) continue
      // a real mix of colours: use the paint closest to the block's average
      let r = 0
      let g = 0
      let b = 0
      let n = 0
      for (let j = 0; j < scale; j++) {
        for (let i = 0; i < scale; i++) {
          const p = ((y * scale + j) * bigWidth + x * scale + i) * 4
          if (data[p + 3] >= 128) {
            r += data[p]
            g += data[p + 1]
            b += data[p + 2]
            n++
          }
        }
      }
      indices[pixel] = nearestPaint(rgbToLab(r / n, g / n, b / n), lab, match)
    }
  }
  return indices
}
