import { describe, expect, it } from 'vitest'
import { greyPaints, isGreyImage } from '../../src/engine/image/greys'
import type { Rgb } from '../../src/engine/types'

const pixels = (colors: Rgb[]) => new Uint8ClampedArray(colors.flatMap((c) => [...c, 255]))

describe('black and white pictures', () => {
  it('are recognised, unless they have a colour accent', () => {
    const greys = Array.from({ length: 999 }, (_, i): Rgb => [i % 256, i % 256, (i % 256) + 2])
    expect(isGreyImage(pixels(greys))).toBe(true)
    expect(isGreyImage(pixels([...greys, [200, 20, 40], [200, 20, 40]]))).toBe(false)
  })

  it('use the grey paints only, when there are enough of them', () => {
    const palette: Rgb[] = [
      [0, 0, 0],
      [255, 0, 0],
      [60, 60, 60],
      [120, 120, 120],
      [255, 255, 255],
    ]
    expect(greyPaints(palette)).toEqual([0, 2, 3, 4])
    expect(greyPaints(palette.slice(0, 3))).toEqual([0, 1, 2])
  })
})
