import { inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { crc32, indexedPng } from '../../src/app/export/indexed-png'
import { parsePlace, wplaceTemplate } from '../../src/app/export/wplace'

// the chunks of a PNG, checking each checksum
function chunks(file: Uint8Array) {
  const view = new DataView(file.buffer)
  const found: Record<string, Uint8Array> = {}
  for (let at = 8; at < file.length; ) {
    const length = view.getUint32(at)
    const type = String.fromCharCode(...file.subarray(at + 4, at + 8))
    expect(view.getUint32(at + 8 + length)).toBe(crc32(file.subarray(at + 4, at + 8 + length)))
    found[type] = file.subarray(at + 8, at + 8 + length)
    at += length + 12
  }
  return found
}

describe('indexed PNG', () => {
  it('holds only the colours in use, with transparency first, scaled up', async () => {
    const palette = [
      [1, 2, 3],
      [4, 5, 6],
      [7, 8, 9],
    ]
    const { IHDR, PLTE, tRNS, IDAT } = chunks(await indexedPng([2, -1, 0, 2], 2, 2, palette, 2))
    expect([...IHDR]).toEqual([0, 0, 0, 4, 0, 0, 0, 4, 8, 3, 0, 0, 0])
    expect([...PLTE]).toEqual([0, 0, 0, 7, 8, 9, 1, 2, 3])
    expect([...tRNS]).toEqual([0])
    expect([...inflateSync(IDAT)]).toEqual([
      0, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1,
    ])
  })
})

describe('wplace template', () => {
  it('reads tile coordinates and map links', () => {
    expect(parsePlace('1024, 1024, 5, 7')).toEqual({ x: 1024005, y: 1024007 })
    expect(parsePlace('https://wplace.live/?lat=0&lng=0&zoom=14')).toEqual({
      x: 1024000,
      y: 1024000,
    })
    expect(parsePlace('1024, 5')).toBeNull()
    expect(parsePlace('3000, 1, 1, 1')).toBeNull()
  })

  it('puts the corners of the image on the map', () => {
    const { bounds } = wplaceTemplate('a', 'data:,', 100, 50, { x: 1024000, y: 1024000 }, 'id')
    expect(bounds.north).toBeCloseTo(0)
    expect(bounds.west).toBeCloseTo(0)
    expect(bounds.east).toBeCloseTo((100 / 2048000) * 360)
    expect(bounds.south).toBeLessThan(0)
  })
})
