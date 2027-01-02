/** "Checkerboard": flat areas painted with solid colours or dotted pairs, with coloured outlines. */

import type { ConvertResult, Lab, Pixels, Rgb } from '../types'
import { gap, labOfRgb } from './colour'
import { groupColours, nearestOf } from './groups'
import { separateInk } from './ink'
import { closestMix, listMixes, type Mix } from './mixes'

// removes single pixel noise between groups of similar colour; strong details such as letters stay
function removeSpecks(labels: Int16Array, centres: Lab[], width: number, height: number) {
  const result = labels.slice()
  // the labels around one pixel and how often each appears, in the order they are first seen
  const seen = new Int16Array(9)
  const votes = new Uint8Array(9)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      const own = labels[i]
      if (own < 0) continue
      let found = 0
      let mine = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const label = labels[i + dy * width + dx]
          if (label < 0) continue
          if (label === own) mine++
          let slot = 0
          while (slot < found && seen[slot] !== label) slot++
          if (slot === found) {
            seen[found] = label
            votes[found++] = 1
          } else {
            votes[slot]++
          }
        }
      }
      if (mine > 3) continue
      let most = 0
      for (let slot = 1; slot < found; slot++) if (votes[slot] > votes[most]) most = slot
      if (gap(centres[seen[most]], centres[own]) < 0.01) result[i] = seen[most]
    }
  }
  return result
}

// Where two shades touch without a line between them, paint a narrow band halfway between.
function softSteps(
  labels: Int16Array,
  ink: Uint8Array,
  centres: Lab[],
  mixes: Mix[],
  width: number,
  height: number,
  strength: number,
) {
  const band = new Map<number, Mix>()
  const steps = new Map<number, Mix>()
  // the pixels next to each one, then the ones two away
  const stepX = [1, 0, -1, 0, 2, 0, -2, 0]
  const stepY = [0, 1, 0, -1, 0, 2, 0, -2]
  for (let i = 0; i < labels.length; i++) {
    const own = labels[i]
    if (own < 0 || ink[i]) continue
    const x = i % width
    const y = (i / width) | 0
    for (let n = 0; n < 8; n++) {
      const dx = stepX[n]
      const dy = stepY[n]
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
      const j = ny * width + nx
      const other = labels[j]
      if (other < 0 || other === own || ink[j]) continue
      // nor a line halfway
      if (ink[(y + (dy >> 1)) * width + x + (dx >> 1)]) continue
      const difference = gap(centres[own], centres[other])
      if (difference <= 0.0025 || difference >= 0.022) continue
      const pair = Math.min(own, other) * centres.length + Math.max(own, other)
      let step = steps.get(pair)
      if (!step) {
        const middle = centres[own].map((v, c) => (v + centres[other][c]) / 2)
        step = closestMix(mixes, middle, strength)
        steps.set(pair, step)
      }
      band.set(i, step)
      break
    }
  }
  return band
}

export async function paintMosaic(
  pixels: Pixels,
  width: number,
  height: number,
  scale: number,
  palette: Rgb[],
  strength: number,
): Promise<ConvertResult> {
  const count = width * height
  const { ink, fill, source } = await separateInk(pixels, width, height, scale)

  const opaque: number[] = []
  const colours: Lab[] = []
  // pixels of the same colour share one lab value
  const labByColour = new Map<number, Lab>()
  for (let i = 0; i < count; i++) {
    if (source[i * 4 + 3] < 128) continue
    opaque.push(i)
    const key = (fill[i * 4] << 16) | (fill[i * 4 + 1] << 8) | fill[i * 4 + 2]
    let lab = labByColour.get(key)
    if (!lab) {
      lab = labOfRgb([fill[i * 4], fill[i * 4 + 1], fill[i * 4 + 2]])
      labByColour.set(key, lab)
    }
    colours.push(lab)
  }

  const indices = new Int16Array(count).fill(-1)
  const primary = new Int16Array(count).fill(-1)
  const secondary = new Int16Array(count).fill(-1)
  const level = new Uint8Array(count)
  const blendColor = new Int16Array(count).fill(-1)
  const blendAmount = new Uint8Array(count)
  const result = {
    indices,
    source,
    width,
    height,
    shading: { primary, secondary, level },
    blendColor,
    blendAmount,
  }
  if (!opaque.length) return result

  const centres = groupColours(colours)
  let labels = new Int16Array(count).fill(-1)
  opaque.forEach((i, n) => {
    labels[i] = nearestOf(centres, colours[n])
  })
  for (let pass = 0; pass < 2; pass++) labels = removeSpecks(labels, centres, width, height)

  // the largest groups choose their paint first
  const mixes = listMixes(palette)
  const solids = mixes.filter((mix) => mix.level === 0)
  const area = new Array(centres.length).fill(0)
  for (const i of opaque) area[labels[i]]++
  const paints: Mix[] = []
  const taken: [Lab, Mix][] = []
  for (const k of [...centres.keys()].sort((a, b) => area[b] - area[a])) {
    paints[k] = closestMix(mixes, centres[k], strength, taken)
    taken.push([centres[k], paints[k]])
  }
  const flat = centres.map((centre) => closestMix(solids, centre).a)
  // outlines are a darker shade of the colour beside them
  const outline = centres.map(
    ([l, a, b]) => closestMix(solids, [l * 0.5, a * 1.05 + 0.012, b * 1.05 - 0.012]).a,
  )
  const band = softSteps(labels, ink, centres, mixes, width, height, strength)

  for (const i of opaque) {
    const k = labels[i]
    if (ink[i]) {
      indices[i] = primary[i] = outline[k]
      continue
    }
    const paint = band.get(i) ?? paints[k]
    indices[i] = flat[k]
    primary[i] = paint.a
    if (!paint.level) continue
    secondary[i] = paint.b
    level[i] = paint.level
    // for the other dithering patterns, which mix into the solid colour
    if (paint.a === flat[k]) {
      blendColor[i] = paint.b
      blendAmount[i] = (paint.level / 8) * 255
    }
  }
  return result
}
