/** The conversions whose output is pinned by tests/unit/engine.test.ts. */
import type { Scene } from './images'

export const PALETTE: [number, number, number][] = `000000 3c3c3c 787878 d2d2d2 ffffff 600018
ed1c24 ff7f27 f6aa09 f9dd3b fffabc 0eb968 13e67b 87ff5e 0c816e 10aea6 13e1be 60f7f2 28509e 4093e4
6b50f6 99b1fb 780c99 aa38b9 e09ff9 cb007a ec1f80 f38da9 684634 95682a f8b277`
  .split(/\s+/)
  .map(
    (hex) =>
      [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number],
  )

const base = {
  mode: 'filter',
  paintZones: 0,
  evenAreas: 3,
  smoothing: 1,
  cleanStray: 1,
  outlines: 0,
  cleanStroke: 0,
  autoStroke: 0,
  fineLines: 0,
  openShadows: 0,
  detail: 0,
  softColors: 2,
  flatBackground: 0,
  pattern: 'artist',
  lightnessWeight: 0.7,
  chromaWeight: 2,
  isFlat: false,
  isPixelArt: false,
  outputSize: null,
  shade: true,
  shadeStrength: 1,
  upscale: 1,
  sizeRatio: 0.3,
}

export interface Case {
  name: string
  scene: Scene
  width: number
  height: number
  scale: number
  options: typeof base
}

const make = (name: string, scene: Scene, changes: object, scale = 3, size = 72): Case => ({
  name,
  scene,
  width: size,
  height: size,
  scale,
  options: { ...base, ...changes, upscale: 1, sizeRatio: 1 / scale },
})

export const CASES: Case[] = [
  make('flat flag', 'flag', { mode: 'flat', isFlat: true }),
  make('flat flag large', 'flag', { mode: 'flat', isFlat: true }, 2, 120),
  make('faithful drawing', 'drawing', { mode: 'faithful' }),
  make('flat drawing with strokes', 'drawing', { mode: 'flat', isFlat: true }, 4, 96),
  make('painted drawing', 'drawing', { paintZones: 1, smoothing: 1, detail: 3, cleanStray: 2 }),
  make('painted photo', 'photo', { paintZones: 1, detail: 4, cleanStray: 2 }),
  make('painted pixel art', 'flag', { paintZones: 1, isPixelArt: true, outputSize: [96, 96] }, 1),
  make('filtered photo', 'photo', { smoothing: 2, cleanStray: 3, detail: 3, fineLines: 5 }),
  make('filtered drawing', 'drawing', { cleanStroke: 3, outlines: 3, fineLines: 10 }),
  make('small drawing auto stroke', 'drawing', { autoStroke: 1, cleanStray: 2 }, 4, 96),
  make('night scene', 'night', { openShadows: 8, smoothing: 3, flatBackground: 1 }),
  make('large single scale', 'photo', { evenAreas: 8, shade: false }, 1, 140),
  make('checkerboard drawing', 'drawing', { mode: 'mosaic' }, 4, 96),
  make('painted with colour mix', 'drawing', { paintZones: 1, pattern: 'mix' }),
  make('clean regions photo', 'photo', {
    cleanRegions: 1,
    smoothing: 2,
    cleanStray: 3,
    detail: 3,
    fineLines: 5,
  }),
  make('clean regions night', 'night', { cleanRegions: 1, openShadows: 8, outlines: 2 }, 1),
  make('faithful', 'photo', { evenAreas: 0, smoothing: 0, cleanStray: 0, softColors: 1 }),
]
