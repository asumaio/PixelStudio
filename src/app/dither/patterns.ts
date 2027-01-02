/** Ordered thresholds, noise, diffusion kernels and hand-drawn patterns. */

import { blueNoise } from './blue-noise'

// Dithering: applied on top of the engine's solid colours, so changing it is instant.
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
// dots that grow from the middle of each cell, like a printed halftone
const CLUSTER = [12, 5, 6, 13, 4, 0, 1, 7, 11, 3, 2, 8, 15, 10, 9, 14]

// ordered dithering: the threshold (0..1) of the pixel at x, y
export function ditherThreshold(pattern, x: number, y: number) {
  switch (pattern) {
    case 'bayer16': {
      // the 4x4 pattern, repeated inside each step of itself
      const coarse = BAYER4[((y >> 2) & 3) * 4 + ((x >> 2) & 3)]
      return (coarse + BAYER4[(y & 3) * 4 + (x & 3)] * 16 + 0.5) / 256
    }
    case 'cluster':
      return (CLUSTER[(y & 3) * 4 + (x & 3)] + 0.5) / 16
    case 'blue':
      return blueNoise(x, y)
    case 'bayer8': {
      const coarse = BAYER4[((y >> 1) & 3) * 4 + ((x >> 1) & 3)]
      return (coarse + BAYER4[(y & 3) * 4 + (x & 3)] * 16 + 0.5) / 256
    }
    case 'bayer2':
      return [0.125, 0.625, 0.875, 0.375][(y & 1) * 2 + (x & 1)]
    case 'checker':
      return (x + y) & 1 ? 0.25 : 0.75
    case 'lines':
      return y & 1 ? 0.25 : 0.75
    default:
      return (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16
  }
}

// error diffusion kernels: [dx, dy, share of the error]
export const DIFFUSION_KERNELS = {
  floyd: [
    [1, 0, 7 / 16],
    [-1, 1, 3 / 16],
    [0, 1, 5 / 16],
    [1, 1, 1 / 16],
  ],
  sierra: [
    [1, 0, 5 / 32],
    [2, 0, 3 / 32],
    [-2, 1, 2 / 32],
    [-1, 1, 4 / 32],
    [0, 1, 5 / 32],
    [1, 1, 4 / 32],
    [2, 1, 2 / 32],
    [-1, 2, 2 / 32],
    [0, 2, 3 / 32],
    [1, 2, 2 / 32],
  ],
  sierraTwo: [
    [1, 0, 4 / 16],
    [2, 0, 3 / 16],
    [-2, 1, 1 / 16],
    [-1, 1, 2 / 16],
    [0, 1, 3 / 16],
    [1, 1, 2 / 16],
    [2, 1, 1 / 16],
  ],
  jarvis: [
    [1, 0, 7 / 48],
    [2, 0, 5 / 48],
    [-2, 1, 3 / 48],
    [-1, 1, 5 / 48],
    [0, 1, 7 / 48],
    [1, 1, 5 / 48],
    [2, 1, 3 / 48],
    [-2, 2, 1 / 48],
    [-1, 2, 3 / 48],
    [0, 2, 5 / 48],
    [1, 2, 3 / 48],
    [2, 2, 1 / 48],
  ],
  stucki: [
    [1, 0, 8 / 42],
    [2, 0, 4 / 42],
    [-2, 1, 2 / 42],
    [-1, 1, 4 / 42],
    [0, 1, 8 / 42],
    [1, 1, 4 / 42],
    [2, 1, 2 / 42],
    [-2, 2, 1 / 42],
    [-1, 2, 2 / 42],
    [0, 2, 4 / 42],
    [1, 2, 2 / 42],
    [2, 2, 1 / 42],
  ],
  burkes: [
    [1, 0, 8 / 32],
    [2, 0, 4 / 32],
    [-2, 1, 2 / 32],
    [-1, 1, 4 / 32],
    [0, 1, 8 / 32],
    [1, 1, 4 / 32],
    [2, 1, 2 / 32],
  ],
  sierraLite: [
    [1, 0, 2 / 4],
    [-1, 1, 1 / 4],
    [0, 1, 1 / 4],
  ],
  atkinson: [
    [1, 0, 1 / 8],
    [2, 0, 1 / 8],
    [-1, 1, 1 / 8],
    [0, 1, 1 / 8],
    [1, 1, 1 / 8],
    [0, 2, 1 / 8],
  ],
}

// repeatable pseudo-random value (0..1) for a position
export const noise = (x: number, y: number) => {
  const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return v - Math.floor(v)
}

const checkerboard = (x: number, y: number, level: number) => {
  if (level === 1) return x % 4 === y % 4 && x % 2 === 0
  if (level === 2) return !(x % 2 || y % 2)
  if (level === 4) return !((x + y) % 2)
  if (level === 6) return !(x % 2 && !(y % 2))
  return !((x % 4 === 1 && y % 4 === 0) || (x % 4 === 3 && y % 4 === 2))
}

// Patterns artists draw by hand. (x, y, level) -> is this pixel a dot of the darker colour?
// level = eighths of the darker colour.
export const ARTIST_PATTERNS = {
  bands: (_x: number, _y: number, level: number) => level > 4,
  artist: checkerboard,
  // the same dots; what differs is how the engine picks the two colours (engine/shading/mix.ts)
  mix: checkerboard,
  hatch: (x: number, y: number, level: number) => {
    if (level === 1) return (x + y) % 8 === 0
    if (level === 2) return (x + y) % 4 === 0
    if (level === 4) return (x + y) % 4 < 2
    if (level === 6) return (x + y) % 4 < 3
    return (x + y) % 8 < 7
  },
}
