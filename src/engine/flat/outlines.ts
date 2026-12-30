/** Drawing the thin strokes of flat art. */

import { shrinkStrokeMask } from '../lines/shrink-strokes'
import { TUNING } from '../tuning'
import type { ColorMatch, Indices, Lab } from '../types'
import { nearestPaint } from './sample'

// Draws the thin strokes over the flat colours, all with the same dark paint.
export function drawStrokes(
  image,
  indices: Indices,
  strokes,
  lab: Lab[],
  match: ColorMatch,
  sizeRatio: number,
) {
  const { width, height, scale, bigWidth, labOfPixel } = image
  const count = width * height
  const original = indices.slice()
  const coverage = new Float32Array(count)
  for (let i = 0; i < strokes.length; i++) {
    if (strokes[i]) {
      const x = ((i % bigWidth) / scale) | 0
      const y = (((i / bigWidth) | 0) / scale) | 0
      coverage[y * width + x] += 1 / (scale * scale)
    }
  }

  // stroke colour: the darkest blend found there
  const darkest = []
  for (let i = 0; i < strokes.length; i += 1 + ((strokes.length / 2e6) | 0)) {
    if (strokes[i]) darkest.push(labOfPixel(i))
  }
  darkest.sort((a, b) => a[0] - b[0])
  const sample = darkest[(darkest.length * 0.03) | 0]
  const wanted = [Math.max(0, sample[0] - 0.12), sample[1] * 0.4, sample[2] * 0.4]
  const pen = nearestPaint(wanted, lab, match)

  const thin = scale === 1 ? strokes : shrinkStrokeMask(strokes, width, height, scale)
  let drawn = thin
  if (sizeRatio <= 0.6) {
    // small size: the outline goes on the darker side, so it doesn't eat the shape
    drawn = outlineOnDarkerSide(original, coverage, lab, width, height)
    keepInnerLines(drawn, thin, width, height, sizeRatio)
  }
  for (let i = 0; i < count; i++) if (drawn[i] && indices[i] >= 0) indices[i] = pen
}

// outline pixels along the borders between colours that mostly have a stroke
function outlineOnDarkerSide(
  indices: Indices,
  coverage,
  lab: Lab[],
  width: number,
  height: number,
) {
  const count = width * height
  const paintCount = lab.length
  const stroked = new Uint32Array(paintCount * paintCount)
  const total = new Uint32Array(paintCount * paintCount)
  const pairOf = (a: number, b: number) => Math.min(a, b) * paintCount + Math.max(a, b)
  for (let i = 0; i < count; i++) {
    for (const j of [(i + 1) % width ? i + 1 : -1, i + width < count ? i + width : -1]) {
      if (j >= 0 && indices[i] >= 0 && indices[j] >= 0 && indices[i] !== indices[j]) {
        const pair = pairOf(indices[i], indices[j])
        total[pair]++
        if (coverage[i] + coverage[j] >= 0.09) stroked[pair]++
      }
    }
  }
  const outline = new Uint8Array(count)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const own = indices[i]
      if (own < 0) continue
      for (const j of [
        x + 1 < width ? i + 1 : -1,
        x ? i - 1 : -1,
        y + 1 < height ? i + width : -1,
        y ? i - width : -1,
      ]) {
        if (j < 0 || indices[j] < 0 || indices[j] === own) continue
        if (lab[own][0] >= lab[indices[j]][0]) continue
        const pair = pairOf(own, indices[j])
        if (stroked[pair] >= total[pair] * 0.6 && coverage[i] + coverage[j] >= 0.02) {
          outline[i] = 1
          break
        }
      }
    }
  }
  return outline
}

// adds the strokes away from any outline, only where colour is left on both sides
function keepInnerLines(outline, thin, width: number, height: number, sizeRatio: number) {
  const count = width * height
  const nearOutline = new Uint8Array(count)
  const inner = new Uint8Array(count)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      if (!thin[i]) continue
      for (let dy = -1; dy <= 1 && !nearOutline[i]; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (outline[i + dy * width + dx]) {
            nearOutline[i] = 1
            break
          }
        }
      }
    }
  }
  const larger = sizeRatio > 0.42
  for (let y = 5; y < height - 5; y++) {
    for (let x = 5; x < width - 5; x++) {
      const i = y * width + x
      if (!thin[i] || outline[i]) continue
      let strokes = 0
      let outlined = 0
      for (let dy = -5; dy <= 5; dy++) {
        for (let dx = -5; dx <= 5; dx++) {
          const u = i + dy * width + dx
          if (thin[u]) {
            strokes++
            outlined += nearOutline[u]
          }
        }
      }
      const limit = larger ? TUNING.flat.innerLineShare : 0.1
      if (outlined < strokes * limit && strokes < (larger ? 46 : 13)) inner[i] = 1
    }
  }
  // only lines of 14 pixels or more
  const visited = new Uint8Array(count)
  for (let seed = 0; seed < count; seed++) {
    if (!inner[seed] || visited[seed]) continue
    const line = [seed]
    visited[seed] = 1
    for (let next = 0; next < line.length; next++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const u = line[next] + dy * width + dx
          if (inner[u] && !visited[u]) {
            visited[u] = 1
            line.push(u)
          }
        }
      }
    }
    if (line.length >= 14) for (const i of line) outline[i] = 1
  }
}
