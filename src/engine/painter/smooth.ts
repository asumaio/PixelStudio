/** Edge and texture preparation before forming zones. */

import { TUNING } from '../tuning'
import { withKernels } from '../wasm/kernels'

// Step 1: clean edges. In-between pixels join the closer side.
export function sharpenTransitions(
  pixels: Float32Array,
  { width, height, opaque }: { width: number; height: number; opaque: Uint8Array },
  passes: number,
) {
  for (let pass = 0; pass < passes; pass++) {
    const source = pixels
    const result = source.slice()
    pixels = withKernels(({ kernels, put, get }) => {
      const to = put(result)
      kernels.sharpen_transitions(put(source), to, put(opaque), width, height)
      return get(to, result)
    })
  }
  return pixels
}

// Step 2: smooth fine texture without crossing edges.
export function smoothTexture(
  pixels: Float32Array,
  { width, height, opaque }: { width: number; height: number; opaque: Uint8Array },
  passes: number,
) {
  const threshold = TUNING.painter.textureThreshold ** 2
  for (let pass = 0; pass < passes; pass++) {
    const source = pixels
    const result = source.slice()
    pixels = withKernels(({ kernels, put, get }) => {
      const to = put(result)
      kernels.smooth_texture(put(source), to, put(opaque), width, height, threshold)
      return get(to, result)
    })
  }
  return pixels
}
