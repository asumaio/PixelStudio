/** Built-in styles and the "Adjust" sliders. */
import type { ConversionPath, Method, Preset } from '../types'
import { withDefaults } from './settings'
import tuned from './tuned.json'

/** "auto" picks one of the others according to the image. */
export const PRESETS: Preset[] = [
  { id: 'auto', name: 'Automatic', icon: 'sparkle', settings: null },
  {
    id: 'flat',
    name: 'Flag / logo',
    icon: 'flag',
    settings: withDefaults({ mode: 'flat' }),
  },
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
      flatBackground: 1,
      saturation: 104,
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
      dither: 1,
      pattern: 'mix',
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
    id: 'clean',
    name: 'Clean photo',
    icon: 'mountain',
    settings: withDefaults({
      cleanRegions: 1,
      fineLines: 5,
      evenAreas: 2,
      smoothing: 2,
      cleanStray: 3,
      detail: 3,
      dither: 1,
      pattern: 'mix',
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
    name: 'Faithful',
    icon: 'image',
    settings: withDefaults({ mode: 'faithful', dither: 1, pattern: 'floyd' }),
  },
]

export const SLIDER_GROUPS = ['Colour', 'Detail', 'Background and border']

// settings the community vote chose over the ones above (see vote/evolve.js)
for (const preset of PRESETS) Object.assign(preset.settings ?? {}, tuned.presets[preset.id])

// [setting, label, minimum, maximum, group, what it does]
export const SLIDERS: [string, string, number, number, number, string][] = [
  ['brightness', 'Brightness', 50, 160, 0, 'Lighter or darker.'],
  ['saturation', 'Saturation', 0, 200, 0, 'How strong the colours are.'],
  ['contrast', 'Contrast', 50, 180, 0, 'Difference between lights and shadows.'],
  ['softColors', 'Soft colours (skin)', 0, 5, 0, 'Higher: fewer harsh oranges on skin.'],
  ['openShadows', 'Open shadows', 0, 20, 0, 'Shows shapes hidden in dark areas.'],
  ['grayscale', 'Black and white', 0, 100, 0, 'How much colour to remove.'],
  ['evenAreas', 'Even out areas', 0, 10, 1, 'Higher: bigger flat areas, less noise.'],
  ['smoothing', 'Smooth textures', 0, 3, 1, 'Removes grain and fabric texture.'],
  ['cleanStray', 'Clean stray pixels', 0, 4, 1, 'Removes single pixels scattered around.'],
  ['detail', 'Keep details', 0, 8, 1, 'Higher: keeps small things like eyes and lettering.'],
  ['fineLines', 'Fine lines', 0, 20, 1, 'Draws thin lines again.'],
  ['cleanStroke', 'Clean stroke', 0, 5, 1, 'Fixes broken or uneven outlines.'],
  ['outlines', 'Enhance outlines', 0, 5, 1, 'Darkens the edges between shapes.'],
  ['border', 'Border around (sticker)', 0, 12, 2, 'Width of the border, in pixels.'],
]

const COLOR_SLIDERS = ['saturation', 'contrast', 'brightness', 'grayscale', 'border']

// the sliders each conversion path reads; the general filter path reads them all
export const SLIDERS_BY_PATH: Record<ConversionPath, string[]> = {
  filter: SLIDERS.map(([key]) => key as string),
  zones: ['evenAreas', 'smoothing', 'cleanStray', 'detail', ...COLOR_SLIDERS],
  regions: [
    'evenAreas',
    'smoothing',
    'cleanStray',
    'detail',
    'fineLines',
    'outlines',
    'openShadows',
    'softColors',
    ...COLOR_SLIDERS,
  ],
  pixelArt: COLOR_SLIDERS,
  flat: ['softColors', ...COLOR_SLIDERS],
  mosaic: COLOR_SLIDERS,
  faithful: COLOR_SLIDERS,
}

/** The ways an image can be converted, each with its presets (the first is its default). */
export const METHODS: Record<Method, { name: string; hint: string; presets: string[] }> = {
  painted: {
    name: 'Painted',
    hint: 'Flat areas, like by hand',
    presets: ['anime', 'draw', 'sticker'],
  },
  smooth: {
    name: 'Smooth',
    hint: 'Keeps gradients',
    presets: ['photo', 'portrait', 'crisp', 'poster', 'mono', 'stencil', 'dithphoto', 'retro'],
  },
  mosaic: { name: 'Checkerboard', hint: 'Mixes two colours', presets: ['mosaic'] },
  flat: { name: 'Flat', hint: 'Flags and logos', presets: ['flat'] },
}
