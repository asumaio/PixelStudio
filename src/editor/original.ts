/** The original image at the size of the artwork, so that the two compare pixel by pixel. */
import { state } from '../state'

let cache: { source: unknown; canvas: HTMLCanvasElement } | null = null

export function originalAtArtSize(): HTMLCanvasElement {
  const { sourceImage: source, artWidth: width, artHeight: height } = state
  // pixel art with enlarged squares already has a true-size copy
  const pixelArt = source.pix
  if (pixelArt?.w === width && pixelArt.h === height) return pixelArt.c
  if (cache?.source === source && cache.canvas.width === width && cache.canvas.height === height) {
    return cache.canvas
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  // shrinking averages the pixels of each cell; enlarging repeats them
  context.imageSmoothingEnabled = width < source.width
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, width, height)
  cache = { source, canvas }
  return canvas
}
