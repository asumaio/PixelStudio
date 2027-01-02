/** CIELAB and the colour differences defined on it (CIE76, CIE94, CIEDE2000). */
import { srgbToLinear } from './space'

export type CieLab = [number, number, number]

const curve = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (841 / 108) * t + 4 / 29)

export function rgbToCieLab(r: number, g: number, b: number): CieLab {
  r = srgbToLinear(r)
  g = srgbToLinear(g)
  b = srgbToLinear(b)
  // D65 white
  const x = curve((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047)
  const y = curve(0.2126729 * r + 0.7151522 * g + 0.072175 * b)
  const z = curve((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

export const deltaE76 = (p: CieLab, q: CieLab) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])

// CIE94, graphic arts weights; `p` is the reference
export function deltaE94(p: CieLab, q: CieLab) {
  const c1 = Math.hypot(p[1], p[2])
  const dc = c1 - Math.hypot(q[1], q[2])
  const dh2 = Math.max(0, (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 - dc * dc)
  return Math.sqrt((p[0] - q[0]) ** 2 + (dc / (1 + 0.045 * c1)) ** 2 + dh2 / (1 + 0.015 * c1) ** 2)
}

const degrees = 180 / Math.PI
const POW25 = 25 ** 7

// CIEDE2000, after Sharma, Wu and Dalal, "The CIEDE2000 color-difference formula" (2005)
export function deltaE2000(p: CieLab, q: CieLab) {
  const meanC = (Math.hypot(p[1], p[2]) + Math.hypot(q[1], q[2])) / 2
  const g = 0.5 * (1 - Math.sqrt(meanC ** 7 / (meanC ** 7 + POW25)))
  const a1 = p[1] * (1 + g)
  const a2 = q[1] * (1 + g)
  const c1 = Math.hypot(a1, p[2])
  const c2 = Math.hypot(a2, q[2])
  const hue = (b: number, a: number) => (a || b ? (Math.atan2(b, a) * degrees + 360) % 360 : 0)
  const h1 = hue(p[2], a1)
  const h2 = hue(q[2], a2)
  let dh = 0
  let meanH = h1 + h2
  if (c1 && c2) {
    dh = h2 - h1
    if (dh > 180) dh -= 360
    else if (dh < -180) dh += 360
    if (Math.abs(h1 - h2) <= 180) meanH = (h1 + h2) / 2
    else meanH = (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2
  }
  const dL = q[0] - p[0]
  const dC = c2 - c1
  const dH = 2 * Math.sqrt(c1 * c2) * Math.sin(dh / 2 / degrees)
  const L = (p[0] + q[0]) / 2
  const C = (c1 + c2) / 2
  const t =
    1 -
    0.17 * Math.cos((meanH - 30) / degrees) +
    0.24 * Math.cos((2 * meanH) / degrees) +
    0.32 * Math.cos((3 * meanH + 6) / degrees) -
    0.2 * Math.cos((4 * meanH - 63) / degrees)
  const sl = 1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2)
  const sc = 1 + 0.045 * C
  const sh = 1 + 0.015 * C * t
  const rt =
    -2 *
    Math.sqrt(C ** 7 / (C ** 7 + POW25)) *
    Math.sin((60 * Math.exp(-(((meanH - 275) / 25) ** 2))) / degrees)
  return Math.sqrt((dL / sl) ** 2 + (dC / sc) ** 2 + (dH / sh) ** 2 + rt * (dC / sc) * (dH / sh))
}
