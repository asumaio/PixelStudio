/** Built-in styles and the "Adjust" sliders. */
import type { Preset } from '../types'
import { withDefaults } from './settings'

/** "auto" picks one of the others according to the image. */
export const PRESETS: Preset[] = [
  { id: 'auto', name: 'Automatic', icon: 'sparkle', settings: null },
  { id: 'flat', name: 'Flag / logo', icon: 'flag', settings: withDefaults({ mode: 'flat' }) },
  {
    id: 'draw',
    name: 'Drawing',
    icon: 'pencil',
    settings: withDefaults({
      paintZones: 1,
      fineLines: 10,
      evenAreas: 2,
      cleanStray: 2,
      autoStroke: 1,
      detail: 3,
      flatBackground: 1,
      dither: 1,
      pattern: 'artist',
    }),
  },
  {
    id: 'anime',
    name: 'Anime',
    icon: 'star',
    settings: withDefaults({
      paintZones: 1,
      fineLines: 10,
      cleanStray: 2,
      autoStroke: 1,
      detail: 4,
      softColors: 1,
      saturation: 112,
      flatBackground: 1,
      dither: 1,
      pattern: 'artist',
    }),
  },
  {
    id: 'mosaic',
    name: 'Checkerboard',
    icon: 'grid',
    settings: withDefaults({ mode: 'mosaic', dither: 1, pattern: 'artist' }),
  },
  {
    id: 'photo',
    name: 'Photo',
    icon: 'mountain',
    settings: withDefaults({
      fineLines: 5,
      evenAreas: 2,
      smoothing: 2,
      cleanStray: 3,
      detail: 3,
      saturation: 108,
      dither: 1,
      pattern: 'artist',
    }),
  },
  {
    id: 'portrait',
    name: 'Portrait',
    icon: 'face',
    settings: withDefaults({
      fineLines: 7,
      evenAreas: 1,
      cleanStray: 3,
      detail: 4,
      softColors: 3,
      contrast: 106,
      dither: 1,
      pattern: 'artist',
    }),
  },
  {
    id: 'poster',
    name: 'Pop poster',
    icon: 'poster',
    settings: withDefaults({
      evenAreas: 8,
      smoothing: 3,
      cleanStray: 3,
      outlines: 3,
      softColors: 0,
      saturation: 145,
      contrast: 120,
    }),
  },
  {
    id: 'mono',
    name: 'Black and white',
    icon: 'moon',
    settings: withDefaults({
      fineLines: 7,
      evenAreas: 2,
      cleanStray: 2,
      detail: 2,
      grayscale: 100,
      contrast: 112,
      dither: 1,
      pattern: 'artist',
    }),
  },
  {
    id: 'stencil',
    name: '2-tone stencil',
    icon: 'ghost',
    settings: withDefaults({
      evenAreas: 6,
      smoothing: 2,
      cleanStray: 2,
      grayscale: 100,
      contrast: 135,
      blackWhite: 1,
    }),
  },
  {
    id: 'sticker',
    name: 'Sticker',
    icon: 'sticker',
    settings: withDefaults({
      paintZones: 1,
      fineLines: 10,
      evenAreas: 4,
      cleanStray: 2,
      cleanStroke: 3,
      removeBackground: 1,
      border: 3,
      dither: 1,
      pattern: 'artist',
    }),
  },
  {
    id: 'dithphoto',
    name: 'Dithered photo',
    icon: 'grid',
    settings: withDefaults({ evenAreas: 0, cleanStray: 0, dither: 1 }),
  },
  {
    id: 'retro',
    name: 'Retro 8-bit',
    icon: 'sparkle',
    settings: withDefaults({
      evenAreas: 1,
      saturation: 125,
      contrast: 110,
      dither: 1,
      pattern: 'bayer2',
      ditherStrength: 130,
    }),
  },
  {
    id: 'crisp',
    name: 'Faithful (no filters)',
    icon: 'image',
    settings: withDefaults({ evenAreas: 0, smoothing: 0, cleanStray: 0, softColors: 1 }),
  },
]

// the style "auto" stands for with the current image
export // busy or dark drawing: don't paint by zones

// [setting, label, minimum, maximum]
const SLIDERS = [
  ['evenAreas', 'Even out areas', 0, 10],
  ['smoothing', 'Smooth textures', 0, 3],
  ['cleanStray', 'Clean stray pixels', 0, 4],
  ['cleanStroke', 'Clean stroke', 0, 5],
  ['fineLines', 'Fine lines', 0, 20],
  ['detail', 'Enhance details', 0, 8],
  ['outlines', 'Enhance outlines', 0, 5],
  ['softColors', 'Soft colours (skin)', 0, 5],
  ['saturation', 'Saturation', 0, 200],
  ['contrast', 'Contrast', 50, 180],
  ['brightness', 'Brightness', 50, 160],
  ['openShadows', 'Open shadows', 0, 20],
  ['grayscale', 'Black and white', 0, 100],
  ['border', 'Border around (sticker)', 0, 12],
]

// the only sliders the checkerboard style (mode 'mosaic') listens to
export const MOSAIC_SLIDERS = ['saturation', 'contrast', 'brightness', 'grayscale', 'border']

// these do nothing when painting by zones
export const FILTER_ONLY = [
  'cleanStroke',
  'fineLines',
  'outlines',
  'softColors',
  'openShadows',
  'flatBackground',
]
