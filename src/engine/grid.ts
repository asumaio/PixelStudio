/** Helpers for images stored as flat arrays: pixel `i` is at `x = i % width`. */
import type { Pixels } from './types'

// Helpers for images stored as flat arrays: pixel i is at x = i % width, y = (i / width) | 0.
// right, left, down, up; -1 (or a negative number) means outside the image
export const neighbors4 = (i: number, width: number, count: number) => [
  (i + 1) % width ? i + 1 : -1,
  i % width ? i - 1 : -1,
  i + width < count ? i + width : -1,
  i - width,
]

// brightness of the pixel that starts at byte p of an RGBA array
export const lumaAt = (data: Pixels, p: number) =>
  0.3 * data[p] + 0.59 * data[p + 1] + 0.11 * data[p + 2]

// Connected region starting at `seed`: every 4-neighbour accepted by `joins` is added.
// `visited` is shared between calls so each pixel belongs to one region only.
export function floodRegion(seed: number, visited, width: number, count: number, joins) {
  const region = [seed]
  visited[seed] = 1
  const add = (j: number) => {
    if (!visited[j] && joins(j)) {
      visited[j] = 1
      region.push(j)
    }
  }
  // the same order as neighbors4: right, left, down, up
  for (let next = 0; next < region.length; next++) {
    const i = region[next]
    if ((i + 1) % width) add(i + 1)
    if (i % width) add(i - 1)
    if (i + width < count) add(i + width)
    if (i >= width) add(i - width)
  }
  return region
}

// for a region of one value: how often each other value (>= 0) touches it
export function borderingValues(region, values, width: number, count: number) {
  const own = values[region[0]]
  const touching = new Map()
  const look = (j: number) => {
    const value = values[j]
    if (value < 0 || value === own) return
    touching.set(value, (touching.get(value) || 0) + 1)
  }
  for (const i of region) {
    if ((i + 1) % width) look(i + 1)
    if (i % width) look(i - 1)
    if (i + width < count) look(i + width)
    if (i >= width) look(i - width)
  }
  return touching
}
