/** Black and white pictures are painted with the grey paints only. */

import type { Pixels, Rgb } from '../types'

// a JPEG grey may be a few levels off; a real accent (red lips) is far more colourful
export function isGreyImage(data: Pixels) {
  let seen = 0
  let tinted = 0
  let coloured = 0
  for (let p = 0; p < data.length; p += 4) {
    if (data[p + 3] < 128) continue
    seen++
    const high = Math.max(data[p], data[p + 1], data[p + 2])
    const spread = high - Math.min(data[p], data[p + 1], data[p + 2])
    if (spread > 12) tinted++
    if (spread > 24) coloured++
  }
  return seen > 0 && tinted <= seen * 0.02 && coloured <= seen * 0.001
}

export const isGreyPaint = (rgb: Rgb) => Math.max(...rgb) - Math.min(...rgb) <= 4

// Tinted paints close to a grey in lightness otherwise show up as olive or navy specks.
// Returns the palette positions to use: all of them when there are too few greys to shade with.
export function greyPaints(palette: Rgb[]) {
  const all = palette.map((_, i) => i)
  const greys = all.filter((i) => isGreyPaint(palette[i]))
  return greys.length >= 4 ? greys : all
}
