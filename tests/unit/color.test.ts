import { describe, expect, it } from 'vitest'
import { denoiseWanted } from '../../src/engine/color/denoise-wanted'
import { createPerceptualMatcher } from '../../src/engine/color/perceptual'
import { rgbToLab } from '../../src/engine/color/space'
import type { Rgb } from '../../src/engine/types'

const match = createPerceptualMatcher({ lightnessWeight: 0.7, chromaWeight: 2, softColors: 2 })
const closest = (wanted: Rgb, palette: Rgb[]) => {
  const scores = palette.map((paint) => match(rgbToLab(...wanted), rgbToLab(...paint)))
  return palette[scores.indexOf(Math.min(...scores))]
}

describe('perceptual matcher', () => {
  it('keeps a grey neutral even when a tinted paint has the closer lightness', () => {
    const blueGrey: Rgb = [51, 57, 65]
    const darkGrey: Rgb = [60, 60, 60]
    expect(closest([54, 54, 54], [blueGrey, darkGrey])).toEqual(darkGrey)
  })

  it('does not turn a visible colour grey', () => {
    const grey: Rgb = [120, 120, 120]
    const olive: Rgb = [90, 148, 74]
    expect(closest([120, 140, 100], [grey, olive])).toEqual(olive)
  })
})

describe('grain before the colour choice', () => {
  it('evens out grain and keeps an edge', () => {
    // two flat halves with a little grain
    const data = new Uint8ClampedArray(8 * 4 * 4)
    for (let i = 0; i < 32; i++) {
      const value = (i % 8 < 4 ? 60 : 200) + (i % 2 ? 3 : -3)
      data.set([value, value, value, 255], i * 4)
    }
    const calm = denoiseWanted(data, 8, 4)
    const spread = (pixels: Uint8ClampedArray) => Math.abs(pixels[8 * 4] - pixels[9 * 4])
    expect(spread(calm)).toBeLessThan(spread(data))
    expect(calm[3 * 4]).toBeLessThan(70)
    expect(calm[4 * 4]).toBeGreaterThan(190)
  })
})
