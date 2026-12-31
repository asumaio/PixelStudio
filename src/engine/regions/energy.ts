/**
 * Choosing one paint per pixel by minimising an energy over the whole picture (a Markov random
 * field solved with iterated conditional modes). A paint is good when it is close to the abstracted
 * colour, when the step to each neighbour's paint looks like the step in the image (edges and
 * details survive, no invented steps in gradients), and when it does not break an even area
 * (smooth region borders, no stray pixels).
 */

import type { Indices, Lab } from '../types'

export interface EnergyWeights {
  /** weight of matching the steps between neighbours */
  gradient: number
  /** price of two different paints side by side in an even area */
  boundary: number
  /** how big a step in the image makes that price fade away */
  edge: number
}

export function solveEnergy(
  /** OKLab of the image, three values per pixel */
  image: Float32Array,
  /** for each pixel, the row of `costs` holding the price of every paint; -1 = transparent */
  colourOfPixel: Int32Array,
  costs: Float32Array[],
  paints: Lab[],
  chosen: number[],
  width: number,
  height: number,
  weights: EnergyWeights,
): Indices {
  const count = width * height
  // the cheapest paints of each colour are always worth trying
  const favourites = costs.map((cost) => [...chosen].sort((a, b) => cost[a] - cost[b]).slice(0, 4))
  const labels = new Int16Array(count).fill(-1)
  for (let i = 0; i < count; i++) {
    if (colourOfPixel[i] >= 0) labels[i] = favourites[colourOfPixel[i]][0]
  }

  // eight neighbours; diagonals count less, which keeps borders from turning into staircases.
  // They come in opposite pairs, so each link is stored once, on the pixel of the even direction.
  const offsets = [1, -1, width, -width, width + 1, -width - 1, width - 1, 1 - width]
  const nearness = [1, 1, 1, 1, 0.7, 0.7, 0.7, 0.7]
  const links = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    const x = i % width
    for (let n = 0; n < 8; n += 2) {
      const j = i + offsets[n]
      const dx = (j % width) - x
      if (j < 0 || j >= count || dx > 1 || dx < -1 || colourOfPixel[j] < 0) continue
      let distance = 0
      for (let c = 0; c < 3; c++) distance += (image[i * 3 + c] - image[j * 3 + c]) ** 2
      links[i * 4 + (n >> 1)] =
        weights.boundary * Math.exp(-distance / weights.edge ** 2) * nearness[n]
    }
  }

  // only pixels whose neighbourhood changed are looked at again
  const dirty = new Uint8Array(count).fill(1)
  const candidates = new Int32Array(12)
  const near = new Int32Array(8)
  const nearLink = new Float64Array(8)
  for (let sweep = 0; sweep < 8; sweep++) {
    let changed = 0
    for (let step = 0; step < count; step++) {
      const i = sweep % 2 ? count - 1 - step : step
      if (!dirty[i] || labels[i] < 0) continue
      dirty[i] = 0
      const x = i % width
      const row = colourOfPixel[i]
      let total = 0
      for (const paint of favourites[row]) candidates[total++] = paint
      // The step term is a sum of squares over the neighbours, so it can be expanded once:
      // weight * |paint|^2 - 2 * paint . pull, plus a part that is the same for every paint.
      let weight = 0
      let pullL = 0
      let pullA = 0
      let pullB = 0
      let neighbours = 0
      for (let n = 0; n < 8; n++) {
        const j = i + offsets[n]
        const dx = (j % width) - x
        if (j < 0 || j >= count || dx > 1 || dx < -1) continue
        const label = labels[j]
        if (label < 0) continue
        const paint = paints[label]
        const w = nearness[n]
        weight += w
        pullL += w * (paint[0] + image[i * 3] - image[j * 3])
        pullA += w * (paint[1] + image[i * 3 + 1] - image[j * 3 + 1])
        pullB += w * (paint[2] + image[i * 3 + 2] - image[j * 3 + 2])
        near[neighbours] = label
        nearLink[neighbours++] = links[(n % 2 ? j : i) * 4 + (n >> 1)]
        let seen = false
        for (let k = 0; k < total; k++) if (candidates[k] === label) seen = true
        if (!seen) candidates[total++] = label
      }

      const cost = costs[row]
      let best = labels[i]
      let bestEnergy = Number.POSITIVE_INFINITY
      for (let k = 0; k < total; k++) {
        const label = candidates[k]
        const [l, a, b] = paints[label]
        let energy =
          cost[label] +
          weights.gradient *
            (weight * (l * l + 2 * (a * a + b * b)) - 2 * (l * pullL + 2 * (a * pullA + b * pullB)))
        for (let n = 0; n < neighbours; n++) if (near[n] !== label) energy += nearLink[n]
        if (energy < bestEnergy) {
          bestEnergy = energy
          best = label
        }
      }
      if (best !== labels[i]) {
        labels[i] = best
        changed++
        for (let n = 0; n < 8; n++) {
          const j = i + offsets[n]
          if (j >= 0 && j < count) dirty[j] = 1
        }
      }
    }
    if (changed < count / 2000) break
  }
  return labels
}
