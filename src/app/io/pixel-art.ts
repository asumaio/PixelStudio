/** Detection of enlarged pixel art and recovery of its true size. */
import type { Pixels } from '../../engine/types'
import { colorBin } from './analyse'

// If the image is enlarged pixel art, returns it at its true size:
// { w, h, g: size of each square, c: canvas }. Otherwise null.
export function detectPixelArt(image) {
  const width = image.width
  const height = image.height
  if (width * height > 16e6 || width < 8 || height < 8) return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(image, 0, 0)
  const { data } = context.getImageData(0, 0, width, height)

  const grid = findGrid(data, width, height)
  if (!grid) {
    // maybe already at true size: few exact colours, no gradients
    if (width * height > 300 * 300) return null
    const colors = new Set()
    for (let p = 0; p < data.length; p += 4) {
      colors.add((data[p] << 16) | (data[p + 1] << 8) | data[p + 2])
    }
    return colors.size <= 64 ? { w: width, h: height, g: 1, c: canvas } : null
  }

  const { size, offsetX, offsetY, rough } = grid
  const columns = Math.round((width - offsetX) / size)
  const rows = Math.round((height - offsetY) / size)
  if (columns < 6 || rows < 6) return null
  const small = document.createElement('canvas')
  small.width = columns
  small.height = rows
  const smallContext = small.getContext('2d')
  const result = smallContext.createImageData(columns, rows)
  readSquares(result.data, data, width, height, columns, rows, grid)
  if (rough) mergeNoisyColors(result.data)
  smallContext.putImageData(result, 0, 0)
  return { w: columns, h: rows, g: size, c: small }
}

// The largest step where almost every colour change falls on grid lines.
// Accepts crops (offset) and JPEG noise (1 pixel of slack).
function findGrid(data: Pixels, width: number, height: number) {
  // strength of the colour changes at each column and row
  const columnEdges = new Float64Array(width)
  const rowEdges = new Float64Array(height)
  const difference = (p: number, q: number) =>
    Math.abs(data[p] - data[q]) +
    Math.abs(data[p + 1] - data[q + 1]) +
    Math.abs(data[p + 2] - data[q + 2]) +
    Math.abs(data[p + 3] - data[q + 3])
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4
      if (x) {
        const v = difference(p, p - 4)
        if (v > 30) columnEdges[x] += v
      }
      if (y) {
        const v = difference(p, p - width * 4)
        if (v > 30) rowEdges[y] += v
      }
    }
  }
  const total = columnEdges.reduce((a, b) => a + b, 0) + rowEdges.reduce((a, b) => a + b, 0)
  if (!total) return null

  // edge strength that falls on lines `step` apart, starting at `offset`
  const onLines = (edges, length: number, step: number, offset: number, slack: number) => {
    let sum = 0
    for (let k = 0; ; k++) {
      const line = Math.round(offset + k * step)
      if (line - slack >= length) break
      const end = Math.min(length - 1, line + slack)
      for (let q = Math.max(1, line - slack); q <= end; q++) sum += edges[q]
    }
    return sum
  }

  const longest = Math.max(width, height)
  const candidates = []
  for (let n = 8; n <= longest; n++) {
    const step = longest / n
    if (step >= 2 && step <= 128 && step % 1) candidates.push(step)
  }
  for (let step = 2; step <= Math.min(128, (longest / 6) | 0); step++) candidates.push(step)
  candidates.sort((a, b) => b - a)

  // exact lines first, then with slack
  for (const slack of [0, 1]) {
    for (const size of candidates) {
      if (slack && size < 6) break
      let bestX = onLines(columnEdges, width, size, 0, slack)
      let bestY = onLines(rowEdges, height, size, 0, slack)
      let offsetX = 0
      let offsetY = 0
      if (size % 1 === 0) {
        for (let offset = 1; offset < size; offset++) {
          const x = onLines(columnEdges, width, size, offset, slack)
          const y = onLines(rowEdges, height, size, offset, slack)
          if (x > bestX) {
            bestX = x
            offsetX = offset
          }
          if (y > bestY) {
            bestY = y
            offsetY = offset
          }
        }
      }
      if ((bestX + bestY) / total > (slack ? 0.86 : 0.94)) {
        // squares cut at the edge only count if almost half remains
        if (offsetX && offsetX >= size * 0.45) offsetX -= size
        if (offsetY && offsetY >= size * 0.45) offsetY -= size
        return { size, offsetX, offsetY, rough: slack > 0 }
      }
    }
  }
  return null
}

// colour of each square: the most common one in its centre
function readSquares(
  result: Uint8ClampedArray,
  data: Pixels,
  width: number,
  height: number,
  columns,
  rows,
  { size, offsetX, offsetY }: { size: number; offsetX: number; offsetY: number },
) {
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const counts = new Map()
      let best = 0
      let bestCount = 0
      for (let j = 0.25; j < 0.8; j += 0.125) {
        for (let q = 0.25; q < 0.8; q += 0.125) {
          const y = Math.max(0, Math.min(height - 1, Math.floor(offsetY + (row + j) * size)))
          const x = Math.max(0, Math.min(width - 1, Math.floor(offsetX + (column + q) * size)))
          const p = (y * width + x) * 4
          const key =
            ((data[p] >> 3) << 15) |
            ((data[p + 1] >> 3) << 10) |
            ((data[p + 2] >> 3) << 5) |
            (data[p + 3] >> 3)
          const n = (counts.get(key) || 0) + 1
          counts.set(key, n)
          if (n > bestCount) {
            bestCount = n
            best = p
          }
        }
      }
      for (let c = 0; c < 4; c++) result[(row * columns + column) * 4 + c] = data[best + c]
    }
  }
}

// JPEG creates dozens of variations of the same colour: make them one again
function mergeNoisyColors(pixels: Pixels) {
  const found = new Map()
  for (let p = 0; p < pixels.length; p += 4) {
    const key = colorBin(pixels, p, 6)
    let entry = found.get(key)
    if (!entry) {
      found.set(key, (entry = { n: 0, rgb: [pixels[p], pixels[p + 1], pixels[p + 2]], at: [] }))
    }
    entry.n++
    entry.at.push(p)
  }
  const kept = []
  for (const entry of [...found.values()].sort((a, b) => b.n - a.n)) {
    let same = null
    let closest = (entry.n > 2 ? 14 : 24) ** 2
    for (const other of kept) {
      const distance =
        (other.rgb[0] - entry.rgb[0]) ** 2 +
        (other.rgb[1] - entry.rgb[1]) ** 2 +
        (other.rgb[2] - entry.rgb[2]) ** 2
      if (distance < closest) {
        closest = distance
        same = other
      }
    }
    if (!same) kept.push((same = entry))
    for (const p of entry.at) for (let c = 0; c < 3; c++) pixels[p + c] = same.rgb[c]
  }
}
