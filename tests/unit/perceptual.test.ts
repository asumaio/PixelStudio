import { describe, expect, it } from 'vitest'
import { redrawImportant } from '../../src/engine/detail/perceptual'
import { PALETTE } from './helpers/cases'

const options = { lightnessWeight: 0.7, chromaWeight: 2, softColors: 2, detail: 3, paintZones: 0 }

// a light page with a thin dark letter stroke in the middle, lost by an earlier step
function page(size: number) {
  const original = new Uint8ClampedArray(size * size * 4).fill(255)
  for (let y = 16; y < size - 16; y++) {
    for (const x of [28, 29, 36]) original.set([0, 0, 0, 255], (y * size + x) * 4)
  }
  return original
}

describe('redrawImportant', () => {
  const size = 64
  const white = PALETTE.findIndex((c) => c.every((v) => v === 255))
  const black = PALETTE.findIndex((c) => c.every((v) => v === 0))
  const shown = new Int16Array(size * size).fill(white)

  it('draws thin lines again and leaves the empty page alone', () => {
    const result = redrawImportant(page(size), shown, size, size, PALETTE, options as never)
    expect(result.indices[32 * size + 28]).toBe(black)
    expect(result.indices[32 * size + 36]).toBe(black)
    expect(result.indices[32 * size + 32]).toBe(white)
    expect(result.redrawn[2 * size + 2]).toBe(0)
  })
})
