/** The tone curve drawn over the histogram of the image. */
import { CURVE_POINTS, toneCurve } from '../convert/adjust'
import { state } from '../state'
import { $ } from '../ui/dom'

const WIDTH = 256
const HEIGHT = 120

export const CURVE = `<canvas id="curve" width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="Histogram of the image and the tone curve"></canvas>`

const histograms = new WeakMap<object, number[]>()

// how many pixels of a small copy of the image have each lightness
function histogram(image: HTMLImageElement) {
  let counts = histograms.get(image)
  if (counts) return counts
  const factor = Math.min(1, 256 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * factor))
  canvas.height = Math.max(1, Math.round(image.height * factor))
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
  counts = new Array(256).fill(0) as number[]
  for (let p = 0; p < data.length; p += 4) {
    if (data[p + 3] < 128) continue
    counts[Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2])]++
  }
  histograms.set(image, counts)
  return counts
}

export function drawCurve() {
  const canvas = $<HTMLCanvasElement>('curve')
  const context = canvas?.getContext('2d')
  if (!context) return
  context.clearRect(0, 0, WIDTH, HEIGHT)
  const color = getComputedStyle(canvas).color
  context.fillStyle = context.strokeStyle = color
  if (state.sourceImage) {
    const counts = histogram(state.sourceImage)
    // the third highest bar sets the height, so that one flat background doesn't hide the rest
    const top = [...counts].sort((a, b) => b - a)[2] || 1
    context.globalAlpha = 0.25
    for (let x = 0; x < 256; x++) {
      const height = Math.min(1, counts[x] / top) * HEIGHT
      context.fillRect(x, HEIGHT - height, 1, height)
    }
    context.globalAlpha = 1
  }
  const { curveShadows, curveMidtones, curveHighlights } = state.settings
  const table = toneCurve(curveShadows, curveMidtones, curveHighlights)
  const y = (value: number) => HEIGHT - 1 - (value / 255) * (HEIGHT - 2)
  context.lineWidth = 1.5
  context.beginPath()
  for (let x = 0; x < 256; x++) context.lineTo(x, y(table[x]))
  context.stroke()
  for (const x of CURVE_POINTS) context.fillRect(x - 2, y(table[x]) - 2, 5, 5)
}

// dragging the curve moves the point under the pointer, like its slider
export function initCurve() {
  const canvas = $<HTMLCanvasElement>('curve')
  const keys = ['curveShadows', 'curveMidtones', 'curveHighlights']
  let held = -1
  const move = (e: PointerEvent) => {
    if (held < 0) return
    const box = canvas.getBoundingClientRect()
    const value = 255 * (1 - (e.clientY - box.top) / box.height)
    const input = document.querySelector<HTMLInputElement>(`[data-setting="${keys[held]}"]`)!
    input.value = String(Math.round(Math.max(-50, Math.min(50, value - CURVE_POINTS[held]))))
    input.dispatchEvent(new Event('input'))
  }
  canvas.onpointerdown = (e) => {
    const box = canvas.getBoundingClientRect()
    const x = ((e.clientX - box.left) / box.width) * 256
    held = CURVE_POINTS.reduce(
      (best, point, k) => (Math.abs(point - x) < Math.abs(CURVE_POINTS[best] - x) ? k : best),
      0,
    )
    canvas.setPointerCapture(e.pointerId)
    move(e)
  }
  canvas.onpointermove = move
  canvas.onpointerup = canvas.onpointercancel = () => {
    held = -1
  }
}
