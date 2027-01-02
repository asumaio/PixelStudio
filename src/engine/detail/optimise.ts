/** Per-pixel optimisation of the free pixels. */

import { chroma } from '../color/space'
import { TUNING } from '../tuning'
import type { Lab } from '../types'
import { withKernels } from '../wasm/kernels'
import type { Candidates } from './prepare'

// Moves one pixel at a time to the colour with the lowest total cost:
// own colour match + error of the local average + disagreement with similar neighbours.
// The loop itself is `optimise` in wasm/kernels.c; `current` is updated in place.
export function optimise(
  current: Int16Array,
  free: Uint8Array,
  candidates: Candidates,
  wanted: Float32Array,
  active: Uint8Array,
  chromaCap: Float32Array,
  lab: Lab[],
  image: { width: number; height: number },
) {
  const t = TUNING.detail
  const { width, height } = image
  const lightScale = Math.sqrt(t.lightnessWeight)
  const colorScale = Math.sqrt(t.chromaWeight)
  const scaled = Float64Array.from(
    lab.flatMap((l) => [l[0] * lightScale, l[1] * colorScale, l[2] * colorScale]),
  )
  const paintChroma = Float64Array.from(lab, chroma)

  // what a neighbour of another colour costs, worked out once for every pair of palette colours
  const size = lab.length
  const lightStep = new Float64Array(size * size)
  const hueStep = new Float64Array(size * size)
  for (let k = 0; k < size; k++) {
    for (let other = 0; other < size; other++) {
      lightStep[k * size + other] = 0.6 + 2 * Math.min(0.4, Math.abs(lab[k][0] - lab[other][0]))
      hueStep[k * size + other] = Math.hypot(lab[k][1] - lab[other][1], lab[k][2] - lab[other][2])
    }
  }

  // in the order of `Detail` in kernels.c
  const parameters = new ArrayBuffer(9 * 8)
  new Float64Array(parameters, 0, 8).set([
    lightScale,
    colorScale,
    t.neighborWeight,
    t.neighborSharpness,
    t.greyNeighborChroma,
    t.greyNeighborPenalty,
    t.haloLimit,
    t.averageErrorWeight,
  ])
  new Int32Array(parameters, 64, 1)[0] = t.iterations

  withKernels(({ kernels, put, get }) => {
    const chosen = put(current)
    kernels.optimise(
      put(new Uint8Array(parameters)),
      chosen,
      put(free),
      put(active),
      put(candidates.entryOf),
      put(candidates.scores),
      put(candidates.best),
      put(wanted),
      put(chromaCap),
      put(scaled),
      put(paintChroma),
      put(lightStep),
      put(hueStep),
      size,
      width,
      height,
    )
    get(chosen, current)
  })
}
