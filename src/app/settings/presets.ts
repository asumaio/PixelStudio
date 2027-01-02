/** Built-in styles and the "Adjust" sliders. */

import tuned from '../../tuned.json'
import type { ConversionPath, Preset } from '../types'
import { withDefaults } from './settings'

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
    name: 'Black & white',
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
    name: 'Stencil',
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
    name: 'Dotted photo',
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
    name: 'Reduce only',
    icon: 'image',
    settings: withDefaults({ mode: 'faithful', pattern: 'floyd' }),
  },
  {
    id: 'dithered',
    name: 'Dithered',
    icon: 'grid',
    settings: withDefaults({ mode: 'faithful', dither: 1, pattern: 'floyd' }),
  },
]

export const SLIDER_GROUPS = ['Colour', 'Detail', 'Background and border', 'Tone curve']

// settings the community vote chose over the ones above (see vote/evolve.js)
for (const preset of PRESETS) Object.assign(preset.settings ?? {}, tuned.presets[preset.id])

// [setting, label, minimum, maximum, group, what it does]
export const SLIDERS: [string, string, number, number, number, string][] = [
  ['brightness', 'Brightness', 50, 160, 0, 'Lighter or darker.'],
  ['saturation', 'Saturation', 0, 200, 0, 'How strong the colours are.'],
  ['contrast', 'Contrast', 50, 180, 0, 'Difference between lights and shadows.'],
  ['softColors', 'Soft skin', 0, 5, 0, 'Higher: fewer harsh oranges on skin.'],
  ['openShadows', 'Open shadows', 0, 20, 0, 'Shows shapes hidden in dark areas.'],
  ['grayscale', 'Black & white', 0, 100, 0, 'How much colour to remove.'],
  ['hue', 'Hue', -180, 180, 0, 'Turns every colour around the colour wheel.'],
  ['evenAreas', 'Even out areas', 0, 10, 1, 'Higher: bigger flat areas, less noise.'],
  ['smoothing', 'Smooth textures', 0, 3, 1, 'Removes grain and fabric texture.'],
  ['cleanStray', 'Clean stray pixels', 0, 4, 1, 'Removes single pixels scattered around.'],
  ['detail', 'Keep details', 0, 8, 1, 'Higher: keeps small things like eyes.'],
  ['fineLines', 'Fine lines', 0, 20, 1, 'Draws thin lines again.'],
  ['cleanStroke', 'Clean stroke', 0, 5, 1, 'Fixes broken or uneven outlines.'],
  ['outlines', 'Enhance outlines', 0, 5, 1, 'Darkens the edges between shapes.'],
  ['sharpen', 'Sharpen', 0, 10, 1, 'Crisper edges, before the colours are chosen.'],
  ['blur', 'Blur', 0, 6, 1, 'Softens noise, before the colours are chosen.'],
  ['curveShadows', 'Shadows', -50, 50, 3, 'Lifts or deepens the dark tones.'],
  ['curveMidtones', 'Midtones', -50, 50, 3, 'Lifts or deepens the middle tones.'],
  ['curveHighlights', 'Highlights', -50, 50, 3, 'Lifts or deepens the light tones.'],
  ['border', 'Border', 0, 12, 2, 'Width of the border, in pixels.'],
]

const TONE_SLIDERS = [
  'saturation',
  'contrast',
  'brightness',
  'grayscale',
  'hue',
  'curveShadows',
  'curveMidtones',
  'curveHighlights',
  'border',
]
const COLOR_SLIDERS = [...TONE_SLIDERS, 'sharpen', 'blur']

// the sliders each conversion path reads; the general filter path reads them all
export const SLIDERS_BY_PATH: Record<ConversionPath, string[]> = {
  filter: SLIDERS.map(([key]) => key as string),
  zones: ['evenAreas', 'smoothing', 'cleanStray', 'detail', ...COLOR_SLIDERS],
  pixelArt: TONE_SLIDERS,
  flat: ['softColors', ...COLOR_SLIDERS],
  mosaic: COLOR_SLIDERS,
  faithful: ['cleanStray', ...COLOR_SLIDERS],
}

/** The styles as the panel groups them, by preset id. */
export const STYLE_GROUPS: [string, string[]][] = [
  ['Keep as it is', ['crisp', 'dithered']],
  [
    'Redraw',
    [
      'auto',
      'photo',
      'portrait',
      'draw',
      'anime',
      'flat',
      'mosaic',
      'poster',
      'mono',
      'stencil',
      'sticker',
      'dithphoto',
      'retro',
    ],
  ],
]

export const STYLE_HINTS: Record<string, string> = {
  crisp: 'Only resizes and swaps each pixel for your nearest colour.',
  dithered: 'Your colours, mixed with dots to stay close to the original.',
  auto: 'Picks the style from the image.',
  photo: 'For photos: less grain, details kept.',
  portrait: 'For faces: softer skin tones.',
  draw: 'For drawings: flat areas and clean lines.',
  anime: 'For anime: flat colour and sharp lines.',
  flat: 'For flags and logos: exact shapes, solid colour.',
  mosaic: 'Mixes two colours in a checkerboard.',
  poster: 'Strong colours and outlines.',
  mono: 'Greys only.',
  stencil: 'Black and white only.',
  sticker: 'No background, with a border.',
  dithphoto: 'For photos, with dots and no cleaning.',
  retro: 'Coarse dots, like an old console.',
}
