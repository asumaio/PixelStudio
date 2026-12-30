/** Downscaling of a stroke mask keeping lines one pixel wide. */

// Downscales a stroke mask to the final size: thin lines stay continuous and 1 pixel wide.
export function shrinkStrokeMask(mask: Uint8Array, width: number, height: number, scale: number) {
  const count = width * height
  const coverage = new Float32Array(count)
  const result = new Uint8Array(count)
  for (let y = 0; y < height * scale; y++) {
    for (let x = 0; x < width * scale; x++) {
      coverage[((y / scale) | 0) * width + ((x / scale) | 0)] +=
        mask[y * width * scale + x] / (scale * scale)
    }
  }

  // same size: just smooth the mask with a 3x3 majority
  if (scale === 1) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let n = 0
        for (let j = -1; j <= 1; j++) {
          for (let i = -1; i <= 1; i++) {
            const row = Math.min(height - 1, Math.max(0, y + j))
            n += mask[row * width + Math.min(width - 1, Math.max(0, x + i))]
          }
        }
        result[y * width + x] = n >= 5 || (mask[y * width + x] && n >= 3) ? 1 : 0
      }
    }
    return result
  }

  const coverageAt = (x: number, y: number) =>
    x < 0 || y < 0 || x >= width || y >= height ? 0 : coverage[y * width + x]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const v = coverage[y * width + x]
      const ridge =
        (v >= coverageAt(x - 1, y) && v > coverageAt(x + 1, y)) ||
        (v >= coverageAt(x, y - 1) && v > coverageAt(x, y + 1))
      result[y * width + x] = v >= 0.5 || (v >= 0.22 && ridge) ? 1 : 0
    }
  }
  closeGaps(result, coverage, width, height)
  dropFragments(result, coverage, width, height)
  removeCorners(result, coverage, width, height)
  return result
}

// closes 1 pixel gaps when the line continues on both sides
function closeGaps(mask: Uint8Array, coverage, width: number, height: number) {
  const neighborCount = (i: number) => {
    let n = 0
    for (const offset of [1, -1, width, -width, width + 1, width - 1, -width + 1, -width - 1]) {
      n += mask[i + offset]
    }
    return n
  }
  const gaps = []
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      if (mask[i] || coverage[i] < 0.1) continue
      const continues = [
        [1, 0],
        [0, 1],
        [1, 1],
        [1, -1],
      ].some(([dx, dy]) => mask[i + dy * width + dx] && mask[i - dy * width - dx])
      if (continues && neighborCount(i) <= 3) gaps.push(i)
    }
  }
  for (const i of gaps) mask[i] = 1
}

// 1 or 2 pixel fragments are noise, not stroke
function dropFragments(mask: Uint8Array, coverage, width: number, height: number) {
  const visited = new Uint8Array(width * height)
  for (let seed = 0; seed < width * height; seed++) {
    if (!mask[seed] || visited[seed]) continue
    const fragment = [seed]
    visited[seed] = 1
    for (let next = 0; next < fragment.length; next++) {
      const i = fragment[next]
      const x = i % width
      const y = (i / width) | 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const inside = x + dx >= 0 && y + dy >= 0 && x + dx < width && y + dy < height
          const j = i + dy * width + dx
          if (inside && mask[j] && !visited[j]) {
            visited[j] = 1
            fragment.push(j)
          }
        }
      }
    }
    if (fragment.length >= 3) continue
    let total = 0
    for (const i of fragment) total += coverage[i]
    if (total < fragment.length * 0.6) for (const i of fragment) mask[i] = 0
  }
}

// "pixel perfect": removes the L corners that thicken diagonals
function removeCorners(mask: Uint8Array, coverage, width: number, height: number) {
  const on = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!mask[y * width + x] || coverage[y * width + x] >= 0.75) continue
      const left = on(x - 1, y)
      const right = on(x + 1, y)
      const up = on(x, y - 1)
      const down = on(x, y + 1)
      if (left + right === 1 && up + down === 1 && !on(x + (left ? 1 : -1), y + (up ? 1 : -1))) {
        mask[y * width + x] = 0
      }
    }
  }
}
