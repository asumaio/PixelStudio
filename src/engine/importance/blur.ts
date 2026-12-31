/** Separable gaussian blur of one value per pixel, approximated by three box blurs. */

function boxPass(
  from: Float32Array,
  to: Float32Array,
  lines: number,
  length: number,
  step: number,
  stride: number,
  radius: number,
) {
  const size = 2 * radius + 1
  for (let line = 0; line < lines; line++) {
    const start = line * stride
    let sum = 0
    for (let k = -radius; k <= radius; k++) {
      sum += from[start + Math.max(0, Math.min(length - 1, k)) * step]
    }
    for (let k = 0; k < length; k++) {
      to[start + k * step] = sum / size
      sum +=
        from[start + Math.min(length - 1, k + radius + 1) * step] -
        from[start + Math.max(0, k - radius) * step]
    }
  }
}

export function gaussianBlur(data: Float32Array, width: number, height: number, sigma: number) {
  const radius = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2))
  const result = data.slice()
  const other = new Float32Array(data.length)
  for (let pass = 0; pass < 3; pass++) {
    boxPass(result, other, height, width, 1, width, radius)
    boxPass(other, result, width, height, width, 1, radius)
  }
  return result
}
