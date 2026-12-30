/** Gradient dots and pixel-art grid restoration. */

import { floodRegion } from '../grid'
import type { EngineOptions, Indices, Lab, Pixels, Shading } from '../types'
import { zoneDistance } from './distance'

// shading without any dot pattern: every pixel is its own solid colour
export function plainShading(indices: Indices) {
  const count = indices.length
  return {
    primary: indices.slice(),
    secondary: new Int16Array(count).fill(-1),
    level: new Uint8Array(count),
  }
}

// Step 6: dots only on the transition line between two tones of a gradient.
export function dotTransitions(
  shading: Shading,
  indices: Indices,
  lab: Lab[],
  width: number,
  height: number,
) {
  const count = width * height
  const size = new Uint32Array(count)
  const visited = new Uint8Array(count)
  for (let seed = 0; seed < count; seed++) {
    if (visited[seed] || indices[seed] < 0) continue
    const own = indices[seed]
    const region = floodRegion(seed, visited, width, count, (j: number) => indices[j] === own)
    for (const i of region) size[i] = region.length
  }

  const bigZone = Math.max(120, count * 0.004)
  for (let y = 3; y < height - 3; y++) {
    for (let x = 3; x < width - 3; x++) {
      const i = y * width + x
      const a = indices[i]
      if (a < 0 || size[i] < bigZone) continue
      for (const step of [1, -1, width, -width]) {
        const b = indices[i + step]
        if (b < 0 || b === a || size[i + step] < bigZone) continue
        const has = (from: number, distance: number, color: number) => {
          const u = from + distance * step
          const sameRow = step * step > 1 || ((u / width) | 0) === y
          return u >= 0 && u < count && sameRow && indices[u] === color
        }
        // only with room on both sides
        if (!has(i, -2, a) || !has(i, -4, a) || !has(i, 3, b) || !has(i, 5, b)) break
        if (Math.min(lab[a][0], lab[b][0]) < 0.4 || zoneDistance(lab[a], lab[b]) > 0.05) break
        shading.primary[i] = Math.min(a, b)
        shading.secondary[i] = Math.max(a, b)
        shading.level[i] = 4
        break
      }
    }
  }
}

// Pixel art: each square of the original stays a whole square at the requested size.
export function restorePixelGrid(
  indices: Indices,
  source: Pixels,
  width: number,
  height: number,
  options: EngineOptions,
) {
  const [outWidth, outHeight] = options.outputSize
  const count = outWidth * outHeight
  const result = new Int16Array(count)
  const pixels = new Uint8ClampedArray(count * 4)
  for (let y = 0; y < outHeight; y++) {
    for (let x = 0; x < outWidth; x++) {
      const i = y * outWidth + x
      const from =
        Math.min(height - 1, Math.floor(((y + 0.5) * height) / outHeight)) * width +
        Math.min(width - 1, Math.floor(((x + 0.5) * width) / outWidth))
      result[i] = indices[from]
      for (let c = 0; c < 4; c++) pixels[i * 4 + c] = source[from * 4 + c]
    }
  }
  return {
    indices: result,
    source: pixels,
    width: outWidth,
    height: outHeight,
    shading: options.shade ? plainShading(result) : null,
  }
}
