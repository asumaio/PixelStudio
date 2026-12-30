/** Deterministic synthetic images for the engine tests (no files, no browser needed). */

/** A small seeded generator, so that "noise" is the same on every machine. */
function random(seed: number) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

export type Scene = 'flag' | 'drawing' | 'photo' | 'night'

export function makeImage(scene: Scene, width: number, height: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  const noise = random(7)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width
      const v = y / height
      const inCircle = (u - 0.5) ** 2 + (v - 0.45) ** 2 < 0.09
      const onRing = Math.abs(Math.hypot(u - 0.5, v - 0.45) - 0.3) < 0.014
      let rgb: number[]
      if (scene === 'flag') {
        rgb = u < 0.4 ? [4, 106, 56] : [218, 41, 28]
        if ((u - 0.4) ** 2 + (v - 0.5) ** 2 < 0.04) rgb = [255, 229, 0]
        if (Math.abs(u - 0.4) < 0.03 && Math.abs(v - 0.5) < 0.05) rgb = [255, 255, 255]
      } else if (scene === 'drawing') {
        rgb = v > 0.75 ? [90, 160, 80] : [170, 215, 250]
        if (inCircle) rgb = [250, 196 - 60 * v, 150]
        if (onRing || Math.abs(v - 0.75) < 0.006 || Math.abs(u - v) < 0.004) rgb = [20, 16, 24]
      } else {
        const grain = (noise() - 0.5) * (scene === 'night' ? 26 : 36)
        rgb = [40 + 190 * u, 60 + 150 * v, 220 - 170 * u * v].map((c) => c + grain)
        if (inCircle) rgb = [205 + grain, 150 + 60 * u + grain, 120 + grain]
        if (scene === 'night') rgb = rgb.map((c) => c * 0.22)
      }
      data.set([rgb[0], rgb[1], rgb[2], u + v < 0.08 ? 0 : 255], (y * width + x) * 4)
    }
  }
  return data
}
