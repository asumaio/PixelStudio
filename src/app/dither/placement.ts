/** Finds the parts of an image that are smooth enough for dithering to help. */

import { redmeanDistance } from '../../engine/color/redmean'
import type { Pixels } from '../../engine/types'

// neighbours closer than this look like one gradient; further apart they are an edge or a texture
const EDGE_DISTANCE = 2500

// 1 = smooth here. A pixel next to an edge counts as part of it, so that edges stay clean.
export function smoothAreas(source: Pixels, width: number, height: number) {
  const edge = new Uint8Array(width * height)
  const rgb = (i: number) => [source[i * 4], source[i * 4 + 1], source[i * 4 + 2]]
  for (let i = 0; i < edge.length; i++) {
    const right = (i + 1) % width ? i + 1 : -1
    const below = i + width < edge.length ? i + width : -1
    for (const j of [right, below]) {
      if (j >= 0 && redmeanDistance(rgb(i), rgb(j)) > EDGE_DISTANCE) edge[i] = edge[j] = 1
    }
  }
  return edge.map((value) => (value ? 0 : 1))
}
