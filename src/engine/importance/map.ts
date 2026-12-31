/** Where an artist would spend care: faces, eyes, lettering, the subject. */

import { TUNING } from '../tuning'
import { gaussianBlur } from './blur'

// how much pixel colour `lab[i]` looks like skin: warm, mildly colourful, not black or white
function skinTone(lightness: number, a: number, b: number) {
  const c = Math.hypot(a, b)
  const hue = (Math.atan2(b, a) * 180) / Math.PI
  const ramp = (v: number, from: number, to: number) =>
    Math.max(0, Math.min(1, (v - from) / (to - from)))
  return (
    ramp(hue, 15, 35) *
    (1 - ramp(hue, 70, 88)) *
    ramp(c, 0.025, 0.045) *
    (1 - ramp(c, 0.13, 0.17)) *
    ramp(lightness, 0.25, 0.4) *
    (1 - ramp(lightness, 0.88, 0.95))
  )
}

// Importance 0..1 of every pixel, from the original colours in OKLab.
//  - detail that stands out from its surroundings (letters, eyes, a subject on a calm background)
//    counts; the same texture everywhere (grass, gravel, foliage) does not;
//  - skin with some features in it (a face) counts;
//  - a colour unlike its surroundings counts.
export function importanceMap(
  labs: Float32Array,
  opaque: Uint8Array,
  width: number,
  height: number,
) {
  const t = TUNING.importance
  const count = width * height
  const gradient = new Float32Array(count)
  const skin = new Float32Array(count)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      if (!opaque[i]) continue
      const left = x > 0 ? i - 1 : i
      const right = x < width - 1 ? i + 1 : i
      const up = y > 0 ? i - width : i
      const down = y < height - 1 ? i + width : i
      let sum = 0
      for (let c = 0; c < 3; c++) {
        const weight = c ? 2 : 1
        sum +=
          weight *
          ((labs[right * 3 + c] - labs[left * 3 + c]) ** 2 +
            (labs[down * 3 + c] - labs[up * 3 + c]) ** 2)
      }
      gradient[i] = Math.min(t.gradientCap, Math.sqrt(sum))
      skin[i] = skinTone(labs[i * 3], labs[i * 3 + 1], labs[i * 3 + 2])
    }
  }
  const unit = Math.max(2, Math.sqrt(count) / 100)
  const near = gaussianBlur(gradient, width, height, unit)
  const wide = gaussianBlur(gradient, width, height, unit * 8)
  const skinNear = gaussianBlur(skin, width, height, unit * 1.5)

  const contrast = new Float32Array(count)
  const plane = new Float32Array(count)
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < count; i++) plane[i] = labs[i * 3 + c]
    const small = gaussianBlur(plane, width, height, unit)
    const large = gaussianBlur(plane, width, height, unit * 8)
    for (let i = 0; i < count; i++) contrast[i] += (c ? 2 : 1) * (small[i] - large[i]) ** 2
  }

  const map = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    if (!opaque[i]) continue
    const standsOut = near[i] / (wide[i] + t.textureFloor)
    const detail = Math.min(1, near[i] / t.detailScale)
    const face = skinNear[i] * Math.min(1, near[i] / (t.detailScale * 0.6))
    const colour = Math.min(1, Math.sqrt(contrast[i]) / t.colourScale)
    map[i] = Math.min(
      1,
      Math.max(0, standsOut - t.standOutStart) * detail * t.standOutWeight +
        face * t.faceWeight +
        colour * detail * t.colourWeight,
    )
  }
  // whole features, not scattered pixels
  return gaussianBlur(map, width, height, unit)
}
