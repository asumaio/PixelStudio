/** Selection of the palette colours used by the image. */

import { scoreTable } from '../color/matcher'
import { rgbToLab } from '../color/space'
import type { Lab, Pixels } from '../types'

// Picks the set of palette colours that best covers the image, then gives each pixel one of them.
export function chooseColors(
  data: Pixels,
  count: number,
  lab: Lab[],
  settings: { lightnessWeight: number; chromaWeight: number; softColors: number },
) {
  // histogram with 6 bits per channel, to stay quick on huge images
  const binOfColor = new Int32Array(1 << 18).fill(-1)
  const colors = []
  const colorOfPixel = new Int32Array(count).fill(-1)
  for (let i = 0; i < count; i++) {
    if (data[i * 4 + 3] < 128) continue
    const r = data[i * 4]
    const g = data[i * 4 + 1]
    const b = data[i * 4 + 2]
    const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2)
    if (binOfColor[key] < 0) {
      binOfColor[key] = colors.length
      colors.push({ lab: rgbToLab(r, g, b), n: 0 })
    }
    colors[binOfColor[key]].n++
    colorOfPixel[i] = binOfColor[key]
  }
  const table = scoreTable(
    settings,
    colors.map((color) => color.lab),
    lab,
  )
  const scores = colors.map((_color, i) => table.subarray(i * lab.length, (i + 1) * lab.length))

  // add one palette colour at a time: the one that improves the image the most
  const chosen = []
  const bestScore = new Float32Array(colors.length).fill(10)
  while (chosen.length < lab.length) {
    let pick = -1
    let pickGain = 1e-9
    for (let k = 0; k < lab.length; k++) {
      if (chosen.includes(k)) continue
      let gain = 0
      // square root of the count: small details (eyes, threads) also get their own colour
      for (let i = 0; i < scores.length; i++) {
        if (scores[i][k] < bestScore[i]) {
          gain += (bestScore[i] - scores[i][k]) * Math.sqrt(colors[i].n)
        }
      }
      if (gain > pickGain) {
        pickGain = gain
        pick = k
      }
    }
    if (pick < 0) break
    chosen.push(pick)
    scores.forEach((score, i) => {
      if (score[pick] < bestScore[i]) bestScore[i] = score[pick]
    })
  }

  const paintOfColor = scores.map((score) =>
    chosen.reduce((best, k) => (score[k] < score[best] ? k : best), chosen[0]),
  )
  const indices = Int16Array.from(colorOfPixel, (c) => (c < 0 ? -1 : paintOfColor[c]))
  return { chosen, indices }
}
