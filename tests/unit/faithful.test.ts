import { describe, expect, it } from 'vitest'
import { toneCurve } from '../../src/app/convert/adjust'
import { deltaE2000 } from '../../src/engine/color/cie'
import { createPicker, MATCH_METHODS } from '../../src/engine/color/pick'
import { cleanStray } from '../../src/engine/faithful/cleanup'
import type { Rgb } from '../../src/engine/types'

describe('colour difference', () => {
  // pairs 1, 7 and 17 of the test data published by Sharma, Wu and Dalal
  it.each([
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 0, 0], [50, -1, 2], 2.3669],
    [[50, 2.5, 0], [73, 25, -18], 27.1492],
  ])('CIEDE2000 of %j and %j', (p, q, expected) => {
    expect(deltaE2000(p as never, q as never)).toBeCloseTo(expected, 4)
  })

  it.each(MATCH_METHODS)('%s gives a palette colour back as itself', (method) => {
    const palette: Rgb[] = [
      [0, 0, 0],
      [255, 255, 255],
      [237, 28, 36],
      [64, 147, 228],
    ]
    const pick = createPicker(palette, method)
    expect(palette.map(pick)).toEqual([0, 1, 2, 3])
  })
})

describe('cleaning stray pixels', () => {
  const palette: Rgb[] = [
    [100, 100, 100],
    [112, 112, 112],
    [255, 255, 255],
  ]
  const clean = (centre: number, paint: number) => {
    const source = new Uint8ClampedArray(9 * 4).fill(255)
    for (let i = 0; i < 9; i++) source.fill(i === 4 ? centre : 101, i * 4, i * 4 + 3)
    const indices = new Int16Array(9)
    indices[4] = paint
    return cleanStray(indices, source, 3, 3, palette, 1)[4]
  }

  it('moves a near tie to the colour around it', () => {
    expect(clean(107, 1)).toBe(0)
  })

  it('keeps a highlight', () => {
    expect(clean(250, 2)).toBe(2)
  })
})

describe('tone curve', () => {
  it('leaves the image alone when flat', () => {
    expect([...toneCurve(0, 0, 0)]).toEqual(Array.from({ length: 256 }, (_, i) => i))
  })

  it('never turns back on itself', () => {
    const table = toneCurve(50, -50, 50)
    expect(table.every((value, i) => !i || value >= table[i - 1])).toBe(true)
  })
})
