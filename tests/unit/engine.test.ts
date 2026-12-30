import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { convertImage } from '../../src/engine/convert'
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
