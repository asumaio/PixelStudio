/** Colour distances used to form zones. */
import type { Lab } from '../types'

// "Paint by zones" engine, the way a person would do it: split the image into zones of one colour,
// then choose the paint of all zones together so neighbours keep their contrast.
// squared lab distance with colour counting twice as much as lightness
export const zoneDistance = (a: Lab, b: Lab) =>
  (a[0] - b[0]) ** 2 + 2 * ((a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2)

// squared lab distance between pixels i and j of a flat [L, a, b, L, a, b, ...] array
export const pixelGap = (labs: ArrayLike<number>, i: number, j: number) =>
  (labs[i * 3] - labs[j * 3]) ** 2 +
  (labs[i * 3 + 1] - labs[j * 3 + 1]) ** 2 +
  (labs[i * 3 + 2] - labs[j * 3 + 2]) ** 2

export const labAt = (labs: ArrayLike<number>, i: number) => [
  labs[i * 3],
  labs[i * 3 + 1],
  labs[i * 3 + 2],
]
