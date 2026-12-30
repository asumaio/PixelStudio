/** Cleaning of the labelled pixels of flat art. */
import { labDistance } from '../color/space'
import { neighbors4 } from '../grid'

// Under each stroke and its soft margin goes the colour of the nearest zone.
// Returns the mask of the repainted area.
export function fillUnderStrokes(image, strokes, zoom: number) {
  const { bigWidth, bigHeight, labels, pure } = image
  const count = bigWidth * bigHeight
  const neighbors = (i: number) => neighbors4(i, bigWidth, count)
  const margin = Math.max(1, Math.round(1.2 * zoom))
  const covered = strokes.slice()

  let front = []
  for (let i = 0; i < count; i++) if (strokes[i]) front.push(i)
  for (let step = 0; step < margin; step++) {
    const next = []
    for (const i of front) {
      for (const j of neighbors(i)) {
        if (j >= 0 && !covered[j] && pure[j] < 0) {
          covered[j] = 1
          next.push(j)
        }
      }
    }
    front = next
  }
  for (let i = 0; i < count; i++) if (covered[i]) pure[i] = -1

  // spread the surrounding labels into the covered area
  front = []
  const reached = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    if (!covered[i] && pure[i] >= 0 && neighbors(i).some((j) => j >= 0 && covered[j])) {
      front.push(i)
    }
  }
  while (front.length) {
    const next = []
    for (const i of front) {
      for (const j of neighbors(i)) {
        if (j >= 0 && covered[j] && !reached[j] && labels[j] >= 0) {
          reached[j] = 1
          labels[j] = labels[i]
          next.push(j)
        }
      }
    }
    front = next
  }
  return covered
}

// Blended pixels take the label of the most similar pure colour nearby.
export function snapBlendedPixels(image, underStrokes) {
  const { scale, bigWidth, bigHeight, colors, labels, pure, labOfPixel } = image
  const radius = scale * 2
  const step = Math.max(1, scale >> 1)
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] < 0 || pure[i] >= 0 || underStrokes?.[i]) continue
    const x = i % bigWidth
    const y = (i / bigWidth) | 0
    const lab = labOfPixel(i)
    let best = -1
    let bestDistance = 1e9
    const yEnd = Math.min(bigHeight - 1, y + radius)
    const xEnd = Math.min(bigWidth - 1, x + radius)
    for (let j = Math.max(0, y - radius); j <= yEnd; j += step) {
      for (let q = Math.max(0, x - radius); q <= xEnd; q += step) {
        const color = pure[j * bigWidth + q]
        if (color < 0 || color === best) continue
        const distance = labDistance(lab, colors[color].lab)
        if (distance < bestDistance) {
          bestDistance = distance
          best = color
        }
      }
    }
    if (best >= 0) labels[i] = best
  }
}
