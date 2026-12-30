import { describe, expect, it } from 'vitest'
import { channelsOf, cutBand, type FilterTask, runFilter } from '../../src/engine/parallel/filters'
import { makeImage } from './helpers/images'

const width = 40
const height = 33
const image = (scale = 1) => makeImage('photo', width * scale, height * scale)

const TASKS: FilterTask[] = [
  { filter: 'median', data: image(), width, height },
  { filter: 'kuwahara', data: image(), width, height, radius: 3 },
  { filter: 'downscale', data: image(3), width, height, scale: 3 },
  {
    filter: 'smooth',
    data: Float32Array.from({ length: width * height * 3 }, (_, i) => ((i * 7919) % 101) / 400),
    opaque: new Uint8Array(width * height).map((_, i) => (i % 13 ? 1 : 0)),
    width,
    height,
  },
]

// filtering in parallel must not change a single value
describe('filtering in bands', () => {
  it.each(TASKS)('$filter gives the same result as the whole image', (task) => {
    const rowLength = width * channelsOf(task)
    for (const bandHeight of [1, 5, 16]) {
      const joined: number[] = []
      for (let from = 0; from < height; from += bandHeight) {
        const to = Math.min(height, from + bandHeight)
        const { band, skip } = cutBand(task, from, to)
        const output = runFilter(band)
        joined.push(...output.subarray(skip * rowLength, (skip + to - from) * rowLength))
      }
      expect(joined).toEqual(Array.from(runFilter(task)))
    }
  })
})
