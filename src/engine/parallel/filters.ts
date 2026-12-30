/** The filters that can work on one horizontal band of an image at a time. */

import { kuwaharaFilter, medianFilter } from '../image/denoise'
import { downscaleByBlocks } from '../image/downscale'
import { smoothTexture } from '../painter/smooth'
import type { Pixels } from '../types'

// width and height are always the size of the result
export type FilterTask =
  | { filter: 'median'; data: Pixels; width: number; height: number }
  | { filter: 'kuwahara'; data: Pixels; width: number; height: number; radius: number }
  | { filter: 'downscale'; data: Pixels; width: number; height: number; scale: number }
  | { filter: 'smooth'; data: Float32Array; opaque: Uint8Array; width: number; height: number }

export type FilterResult = Pixels | Float32Array

export function runFilter(task: FilterTask): FilterResult {
  switch (task.filter) {
    case 'median':
      return medianFilter(task.data, task.width, task.height)
    case 'kuwahara':
      return kuwaharaFilter(task.data, task.width, task.height, task.radius)
    case 'downscale':
      return downscaleByBlocks(task.data, task.width, task.height, task.scale)
    case 'smooth':
      return smoothTexture(task.data, task, 1)
  }
}

export const channelsOf = (task: FilterTask) => (task.filter === 'smooth' ? 3 : 4)

// how many rows above and below a pixel the filter reads
const marginOf = (task: FilterTask) => {
  if (task.filter === 'median') return 1
  if (task.filter === 'kuwahara') return task.radius
  return task.filter === 'smooth' ? 2 : 0
}

// The task for the result rows from..to only, with the extra rows the filter needs around them.
// `skip` is how many of those extra rows come first in the band's result.
export function cutBand(task: FilterTask, from: number, to: number) {
  const margin = marginOf(task)
  const top = Math.max(0, from - margin)
  const bottom = Math.min(task.height, to + margin)
  // values of the input that make one row of the result
  const scale = task.filter === 'downscale' ? task.scale : 1
  const rowLength = task.width * scale * scale * channelsOf(task)
  const band: FilterTask = {
    ...task,
    height: bottom - top,
    data: task.data.slice(top * rowLength, bottom * rowLength) as any,
  }
  if (band.filter === 'smooth' && task.filter === 'smooth') {
    band.opaque = task.opaque.slice(top * task.width, bottom * task.width)
  }
  return { band, skip: from - top }
}
