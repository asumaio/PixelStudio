/** Adjustments the canvas filters don't have: the tone curve and sharpening. */
import type { Pixels, Settings } from '../../engine/types'

/** Where the three points of the tone curve sit on the input axis. */
export const CURVE_POINTS = [64, 128, 192]

// The tone curve as a table of 256 values: a smooth line through black, the three points and white
// that never turns back on itself (monotone cubic interpolation).
export function toneCurve(shadows: number, midtones: number, highlights: number) {
  const xs = [0, ...CURVE_POINTS, 255]
  const ys = [0, 64 + shadows, 128 + midtones, 192 + highlights, 255]
  for (let k = 1; k < ys.length; k++) ys[k] = Math.max(ys[k - 1], Math.min(255, ys[k]))
  const slope = xs.slice(1).map((x, k) => (ys[k + 1] - ys[k]) / (x - xs[k]))
  const tangent = xs.map((_, k) => {
    const before = slope[k - 1] ?? slope[0]
    const after = slope[k] ?? slope[slope.length - 1]
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after)
  })
  const table = new Uint8ClampedArray(256)
  let k = 0
  for (let x = 0; x < 256; x++) {
    while (x > xs[k + 1]) k++
    const span = xs[k + 1] - xs[k]
    const t = (x - xs[k]) / span
    table[x] = Math.round(
      ys[k] * (1 + 2 * t) * (1 - t) ** 2 +
        tangent[k] * span * t * (1 - t) ** 2 +
        ys[k + 1] * t * t * (3 - 2 * t) +
        tangent[k + 1] * span * t * t * (t - 1),
    )
  }
  return table
}

// unsharp mask with a 3x3 blur, `radius` pixels apart
function sharpen(pixels: Pixels, width: number, radius: number, amount: number) {
  const source = pixels.slice()
  const height = pixels.length / 4 / width
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4
      for (let c = 0; c < 3; c++) {
        let sum = 0
        for (let dy = -1; dy <= 1; dy++) {
          const v = Math.max(0, Math.min(height - 1, y + dy * radius))
          for (let dx = -1; dx <= 1; dx++) {
            const u = Math.max(0, Math.min(width - 1, x + dx * radius))
            sum += source[(v * width + u) * 4 + c]
          }
        }
        pixels[p + c] = source[p + c] + amount * (source[p + c] - sum / 9)
      }
    }
  }
}

// Changes the pixels in place. `scale` is how many of them make one pixel of the result; 0 means
// the squares of pixel art, which are never sharpened.
export function adjustPixels(pixels: Pixels, width: number, settings: Settings, scale: number) {
  const { curveShadows, curveMidtones, curveHighlights } = settings
  if (curveShadows || curveMidtones || curveHighlights) {
    const table = toneCurve(curveShadows, curveMidtones, curveHighlights)
    for (let p = 0; p < pixels.length; p += 4) {
      for (let c = 0; c < 3; c++) pixels[p + c] = table[pixels[p + c]]
    }
  }
  if (settings.sharpen && scale) sharpen(pixels, width, scale, settings.sharpen / 5)
}
