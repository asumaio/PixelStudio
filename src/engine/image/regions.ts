/** Merging of similar neighbouring pixels. */
import type { Pixels } from '../types'

// Merges similar neighbouring pixels into single-colour areas (lines with contrast survive).
export function mergeSimilarRegions(data: Pixels, width: number, height: number, level: number) {
  const count = width * height
  const parent = new Int32Array(count)
  const size = new Int32Array(count).fill(1)
  const sum = new Float64Array(count * 3)
  for (let i = 0; i < count; i++) {
    parent[i] = i
    sum[i * 3] = data[i * 4]
    sum[i * 3 + 1] = data[i * 4 + 1]
    sum[i * 3 + 2] = data[i * 4 + 2]
  }
  const find = (i: number) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  const difference = (a: number, b: number) =>
    Math.max(
      Math.abs(data[a * 4] - data[b * 4]),
      Math.abs(data[a * 4 + 1] - data[b * 4 + 1]),
      Math.abs(data[a * 4 + 2] - data[b * 4 + 2]),
    )

  // neighbouring pairs, sorted by how different they are
  const threshold = level * 5
  const buckets = Array.from({ length: threshold + 1 }, () => [])
  for (let i = 0; i < count; i++) {
    if (data[i * 4 + 3] < 128) continue
    for (const j of [(i + 1) % width ? i + 1 : -1, i + width < count ? i + width : -1]) {
      if (j < 0 || data[j * 4 + 3] < 128) continue
      const d = difference(i, j)
      if (d <= threshold) buckets[d].push(i, j)
    }
  }

  for (const pairs of buckets) {
    for (let e = 0; e < pairs.length; e += 2) {
      let a = find(pairs[e])
      let b = find(pairs[e + 1])
      if (a === b) continue
      let averageGap = 0
      for (let c = 0; c < 3; c++) {
        const gap = Math.abs(sum[a * 3 + c] / size[a] - sum[b * 3 + c] / size[b])
        averageGap = Math.max(averageGap, gap)
      }
      if (averageGap > threshold) continue
      if (size[a] < size[b]) [a, b] = [b, a]
      parent[b] = a
      size[a] += size[b]
      for (let c = 0; c < 3; c++) sum[a * 3 + c] += sum[b * 3 + c]
    }
  }

  const result = data.slice()
  for (let i = 0; i < count; i++) {
    const root = find(i)
    for (let c = 0; c < 3; c++) result[i * 4 + c] = sum[root * 3 + c] / size[root]
  }
  return result
}
