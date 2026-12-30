/** Guessing what kind of image it is, to pick the automatic style. */
import type { Pixels } from '../engine/types'

// pixels of a copy of the image whose longest side is at most `maxSide`
function sample(
  image: any,
  maxSide: number,
  prepare?: (context: CanvasRenderingContext2D, width: number, height: number) => void,
) {
  const factor = Math.min(1, maxSide / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  const width = (canvas.width = Math.max(1, (image.width * factor) | 0))
  const height = (canvas.height = Math.max(1, (image.height * factor) | 0))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  prepare?.(context, width, height)
  context.drawImage(image, 0, 0, width, height)
  return { data: context.getImageData(0, 0, width, height).data, width, height }
}

export const colorBin = (data: Pixels, p: number, bits) => {
  const drop = 8 - bits
  return ((data[p] >> drop) << (2 * bits)) | ((data[p + 1] >> drop) << bits) | (data[p + 2] >> drop)
}

// how many pixels the 8 most common values cover
const topEight = (counts) =>
  [...counts]
    .sort((a, b) => b - a)
    .slice(0, 8)
    .reduce((a, b) => a + b, 0)

// flags and logos: a handful of exactly repeated colours
export function looksFlat(image) {
  const { data, width } = sample(image, 500, (context: CanvasRenderingContext2D) => {
    context.imageSmoothingEnabled = false
  })
  const total = data.length / 4
  const coarse = new Map()
  const fine = new Map()
  let same = 0
  let compared = 0
  for (let p = 0; p < data.length; p += 4) {
    const bin = colorBin(data, p, 4)
    coarse.set(bin, (coarse.get(bin) || 0) + 1)
    const exact = colorBin(data, p, 6)
    fine.set(exact, (fine.get(exact) || 0) + 1)
    if ((p / 4 + 1) % width) {
      compared++
      const difference = Math.max(
        Math.abs(data[p] - data[p + 4]),
        Math.abs(data[p + 1] - data[p + 5]),
        Math.abs(data[p + 2] - data[p + 6]),
      )
      if (difference < 2) same++
    }
  }
  // flags repeat the exact same colour; a dark drawing or a calm photo always varies a little
  const pure = topEight(fine.values()) / total
  if (pure < 0.985 && (pure < 0.93 || same < compared * 0.87)) return false
  return (
    topEight(coarse.values()) / total > 0.9 &&
    [...coarse.values()].filter((n) => n > total * 0.003).length <= 9
  )
}

// drawings have strong outlines and calm areas; photos fail one of the two
export function looksPhoto(image) {
  const { data, width, height } = sample(image, 400)
  const bins = new Map()
  let calm = 0
  let edges = 0
  let count = 0
  for (let p = 0; p < data.length; p += 4) {
    if (data[p + 3] < 128) continue
    const bin = colorBin(data, p, 4)
    bins.set(bin, (bins.get(bin) || 0) + 1)
  }
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = (y * width + x) * 4
      if (data[p + 3] < 128) continue
      let change = 0
      for (const q of [p + 4, p - 4, p + width * 4, p - width * 4]) {
        change = Math.max(
          change,
          Math.abs(data[p] - data[q]) +
            Math.abs(data[p + 1] - data[q + 1]) +
            Math.abs(data[p + 2] - data[q + 2]),
        )
      }
      count++
      if (change < 10) calm++
      if (change > 150) edges++
    }
  }
  const concentration = topEight(bins.values()) / count
  const edgeShare = edges / count
  const calmShare = calm / count
  return !(
    (edgeShare >= 0.075 && calmShare >= 0.25) ||
    (edgeShare > 0.14 && calmShare > 0.1 && calmShare + edgeShare < 0.9 && concentration < 0.6) ||
    (concentration > 0.8 && calmShare > 0.85 && edgeShare > 0.02)
  )
}

// brightness of every pixel and, sorted, how much each one differs from its neighbours
function textureProfile({ data, width, height }: { data: Pixels; width: number; height: number }) {
  const luma = new Float32Array(width * height)
  for (let p = 0; p < width * height; p++) {
    luma[p] = 0.3 * data[p * 4] + 0.59 * data[p * 4 + 1] + 0.11 * data[p * 4 + 2]
  }
  const roughness = []
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x
      const around = luma[p - 1] + luma[p + 1] + luma[p - width] + luma[p + width]
      roughness.push(Math.abs(4 * luma[p] - around))
    }
  }
  roughness.sort((a, b) => a - b)
  return { luma, roughness }
}

function isDarkScene(luma: Float32Array) {
  let dark = 0
  for (const v of luma) if (v < 62) dark++
  return dark > luma.length * 0.42
}

// dark or heavily textured: the filter pipeline keeps detail better than painting by zones
export function tooBusy(image) {
  const pixels = sample(
    image,
    450,
    (context: CanvasRenderingContext2D, width: number, height: number) => {
      context.imageSmoothingQuality = 'high'
      context.fillStyle = '#fff'
      context.fillRect(0, 0, width, height)
    },
  )
  const { luma, roughness } = textureProfile(pixels)
  return isDarkScene(luma) || roughness[(roughness.length * 0.75) | 0] > 20
}

// a soft image with no texture
export function looksSmooth(image) {
  const pixels = sample(image, 450, (context: CanvasRenderingContext2D) => {
    context.imageSmoothingQuality = 'high'
  })
  const { luma, roughness } = textureProfile(pixels)
  return (
    roughness.length > 0 &&
    !isDarkScene(luma) &&
    roughness[(roughness.length * 0.75) | 0] < 4.5 &&
    roughness.filter((v) => v < 2.5).length / roughness.length > 0.55
  )
}
