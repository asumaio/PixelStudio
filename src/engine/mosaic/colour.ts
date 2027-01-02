/** The colour maths of the checkerboard style. */

import { srgbToLinear } from '../color/space'
import type { Lab, Rgb } from '../types'

// the colour values of an image are whole bytes: their linear values are worked out once
const LINEAR = Float64Array.from({ length: 256 }, (_, v) => srgbToLinear(v))
const linear = (v: number) => (v === (v & 255) ? LINEAR[v] : srgbToLinear(v))

export const linearRgb = (rgb: ArrayLike<number>) => [
  linear(rgb[0]),
  linear(rgb[1]),
  linear(rgb[2]),
]

// plain OKLab, from linear RGB: two dotted colours mix as light, so they are averaged in linear RGB
export function labOfLinear([r, g, b]: number[]): Lab {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

export const labOfRgb = (rgb: Rgb) => labOfLinear(linearRgb(rgb))

export const gap = (a: Lab, b: Lab) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
