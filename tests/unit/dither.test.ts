import { describe, expect, it } from 'vitest'
import { blueNoise } from '../../src/app/dither/blue-noise'
import { DIFFUSION_KERNELS, ditherThreshold } from '../../src/app/dither/patterns'
import { smoothAreas } from '../../src/app/dither/placement'

const cells = (size: number, at: (x: number, y: number) => number) =>
  Array.from({ length: size * size }, (_, i) => at(i % size, (i / size) | 0))

describe('threshold tiles', () => {
  it.each([
    ['bayer16', 16, (x: number, y: number) => ditherThreshold('bayer16', x, y)],
    ['blue noise', 32, blueNoise],
  ])('%s uses every level exactly once', (_name, size, at) => {
    expect(new Set(cells(size, at)).size).toBe(size * size)
    expect(Math.min(...cells(size, at))).toBeGreaterThan(0)
    expect(Math.max(...cells(size, at))).toBeLessThan(1)
  })

  it('blue noise spreads its first dots apart', () => {
    const dots = cells(32, blueNoise).flatMap((value, i) =>
      value < 0.05 ? [[i % 32, (i / 32) | 0]] : [],
    )
    for (const [x, y] of dots) {
      for (const [u, v] of dots) {
        if (x !== u || y !== v) expect(Math.hypot(x - u, y - v)).toBeGreaterThan(2)
      }
    }
  })
})

describe('error diffusion', () => {
  it.each(['floyd', 'sierra', 'sierraLite'])('%s passes on all of the error', (name) => {
    const shares = DIFFUSION_KERNELS[name].map(([, , share]) => share)
    expect(shares.reduce((a, b) => a + b)).toBeCloseTo(1)
  })
})

describe('smooth areas', () => {
  it('leaves out both sides of an edge and keeps the gentle gradient', () => {
    const source = new Uint8ClampedArray(
      [10, 14, 18, 200, 204].flatMap((value) => [value, value, value, 255]),
    )
    expect([...smoothAreas(source, 5, 1)]).toEqual([1, 1, 0, 0, 1])
  })
})
