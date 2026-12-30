import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { convertImage } from '../../src/engine/convert'
import { shadeWithMixes } from '../../src/engine/shading/mix'
import type { Rgb } from '../../src/engine/types'
import { CASES, PALETTE } from './helpers/cases'
import { makeImage } from './helpers/images'

const hash = (data: ArrayBufferView | undefined | null) =>
  data
    ? createHash('sha1')
        .update(Buffer.from(data.buffer, data.byteOffset, data.byteLength))
        .digest('hex')
        .slice(0, 12)
    : null

/**
 * Pins the exact output of the engine. A failure means a change altered how images are
 * converted: if that was intended, check the result and run `npm test -- -u`.
 */
describe('convertImage', () => {
  it.each(CASES)('$name', async ({ scene, width, height, scale, options }) => {
    const pixels = makeImage(scene, width * scale, height * scale)
    const result = await convertImage({
      pixels,
      width,
      height,
      scale,
      palette: PALETTE,
      options: options as never,
    })
    const shading = result.shading
    const actual = {
      size: `${result.width}x${result.height}`,
      indices: hash(result.indices),
      shading: shading && [shading.primary, shading.secondary, shading.level].map(hash).join(' '),
      blend: hash(result.blendColor),
      source: hash(result.source),
    }
    expect(actual).toMatchSnapshot()
  })
})

describe('faithful', () => {
  it('keeps every pixel as it is, choosing only the closest colour', async () => {
    const pixels = new Uint8ClampedArray([250, 10, 10, 255, 0, 0, 0, 255, 9, 9, 9, 0])
    const palette: Rgb[] = [
      [0, 0, 0],
      [255, 0, 0],
    ]
    const result = await convertImage({
      pixels,
      width: 3,
      height: 1,
      scale: 1,
      palette,
      options: { mode: 'faithful' } as never,
    })
    expect([...result.indices]).toEqual([1, 0, -1])
    expect(result.source).toBe(pixels)
  })
})

describe('true colour mix', () => {
  const black: Rgb = [0, 0, 0]
  const white: Rgb = [255, 255, 255]
  const grey: Rgb = [100, 100, 100]
  const lightGrey: Rgb = [160, 160, 160]
  const shade = (colour: Rgb, palette: Rgb[]) => {
    const source = new Uint8ClampedArray([...colour, 255])
    const options = { lightnessWeight: 0.7, chromaWeight: 2, softColors: 0, shadeStrength: 1 }
    return shadeWithMixes(source, new Int16Array([0]), new Uint8Array(1), palette, options as never)
  }

  it('uses a solid colour when the palette has it', () => {
    expect(shade(grey, [grey, lightGrey]).level[0]).toBe(0)
  })

  it('mixes two close colours to get the one in between', () => {
    const shading = shade([132, 132, 132], [grey, lightGrey])
    expect(shading.level[0]).toBeGreaterThan(0)
    expect([shading.primary[0], shading.secondary[0]].sort()).toEqual([0, 1])
  })

  it('never dots black into white', () => {
    expect(shade([180, 180, 180], [black, white]).level[0]).toBe(0)
  })
})
