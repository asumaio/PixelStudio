/** Colour conversions. Colours are compared in OKLab: `[lightness, green-red, blue-yellow]`. */
import type { Lab } from '../types'

// Colour maths. Colours are compared in OKLab, a space where distance is close to what the eye sees.
// A "lab" colour is [lightness (0..1), green-red axis, blue-yellow axis].
export const srgbToLinear = (v: number) =>
  (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4

export const linearToSrgb = (v: number) =>
  255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => srgbToLinear(i))

// OKLab exaggerates differences near black; this curve brings them closer to what we see.
export function perceivedLightness(lightness: number) {
  const x = 1.17087379 * lightness - 0.206
  return 0.5 * (x + Math.sqrt(x * x + 0.1405 * lightness))
}

export function rgbToLab(r: number, g: number, b: number) {
  r = LINEAR[r | 0]
  g = LINEAR[g | 0]
  b = LINEAR[b | 0]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    perceivedLightness(0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s),
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

// squared distance between two lab colours
export const labDistance = (a: Lab, b: Lab) =>
  (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2

// how colourful a lab colour is (0 = grey)
export const chroma = (lab: Lab) => Math.hypot(lab[1], lab[2])
