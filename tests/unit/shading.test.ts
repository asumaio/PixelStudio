import { describe, expect, it } from 'vitest'
import { tidyMixes } from '../../src/engine/shading/tidy'
import type { ConvertResult, Rgb } from '../../src/engine/types'

const palette: Rgb[] = [
  [100, 100, 100],
  [160, 160, 160],
  [0, 0, 0],
]
const size = 48

// a smooth grey gradient crossed by a one pixel black line
function shadeGradient() {
  const source = new Uint8ClampedArray(size * size * 4)
  const indices = new Int16Array(size * size)
  for (let i = 0; i < size * size; i++) {
    const x = i % size
    const grey = x === 24 ? 0 : 100 + (60 * x) / (size - 1)
    source.set([grey, grey, grey, 255], i * 4)
    indices[i] = x === 24 ? 2 : x < 24 ? 0 : 1
  }
  const shading = {
    primary: indices.slice(),
    secondary: new Int16Array(size * size).fill(-1),
    level: new Uint8Array(size * size),
  }
  const result = { indices, source, width: size, height: size, shading } as ConvertResult
  const options = { lightnessWeight: 0.7, chromaWeight: 2, softColors: 0, shadeStrength: 1 }
  tidyMixes(result, palette, options as never)
  return shading
}

describe('tidy colour mix', () => {
  const shading = shadeGradient()
  const column = (values: ArrayLike<number>, x: number) =>
    Array.from({ length: size }, (_, y) => values[y * size + x])

  it('keeps a thin line solid', () => {
    expect(new Set(column(shading.primary, 24))).toEqual(new Set([2]))
    expect(Math.max(...column(shading.level, 24))).toBe(0)
  })

  it('dots only the transition, in straight bands', () => {
    const levels = Array.from({ length: size }, (_, x) => column(shading.level, x))
    expect(levels.some((values) => values[0] > 0)).toBe(true)
    expect(levels[0][0]).toBe(0)
    expect(levels[size - 1][0]).toBe(0)
    for (const values of levels) expect(new Set(values).size).toBe(1)
  })
})
