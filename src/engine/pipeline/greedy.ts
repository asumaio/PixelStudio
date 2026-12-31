/** Picking paints one at a time: always the one that improves the image the most. */

import { withKernels } from '../wasm/kernels'

// `costs` has one row per paint and one column per group of colours; `weights` says how much each
// group counts. Calls `next(pick, gain)` with the best paint still unused until it returns false
// or no paint gains more than `minimum`. `best` (the lowest cost of each group so far) is updated.
export function pickGreedily(
  costs: Float32Array,
  paints: number,
  best: Float32Array,
  weights: Float64Array,
  used: Uint8Array,
  minimum: number,
  next: (pick: number, gain: number) => boolean,
) {
  const groups = best.length
  const gainOut = new Float64Array(1)
  withKernels(({ kernels, put, room, get }) => {
    const costsAt = put(costs)
    const bestAt = put(best)
    const weightsAt = put(weights)
    const usedAt = put(used)
    const gainAt = room(gainOut)
    for (;;) {
      const pick = kernels.best_gain(
        costsAt,
        paints,
        groups,
        bestAt,
        weightsAt,
        usedAt,
        minimum,
        gainAt,
      )
      if (pick < 0) break
      for (let i = 0; i < groups; i++) {
        const cost = costs[pick * groups + i]
        if (cost < best[i]) best[i] = cost
      }
      // `put` would move to new memory: the arrays already there are written in place
      new Float32Array(kernels.memory.buffer, bestAt, groups).set(best)
      if (!next(pick, get(gainAt, gainOut)[0])) break
      new Uint8Array(kernels.memory.buffer, usedAt, used.length).set(used)
    }
  })
}
