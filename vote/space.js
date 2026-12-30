/** What the community vote compares: one group per kind of image, and the values tried in it. */

// Settings that are turned on together. "none" is solid colour.
export const SHADING = {
  none: { dither: 0, pattern: 'artist' },
  dots: { dither: 1, pattern: 'artist' },
  mix: { dither: 1, pattern: 'mix' },
}

export const METHOD = {
  flat: { mode: 'flat', paintZones: 0 },
  painted: { mode: 'filter', paintZones: 1 },
}

// parameters whose values stand for several settings
export const CHOICES = { shading: SHADING, method: METHOD }

// Each group starts from a preset of the app. `parameters` lists the values to try for each
// setting; names with a dot are engine constants from src/engine/tuning.ts.
export const GROUPS = {
  anime: {
    preset: 'anime',
    parameters: {
      shading: ['none', 'dots', 'mix'],
      saturation: [100, 104, 112],
      brightness: [100, 108],
      detail: [2, 4, 6],
      cleanStray: [1, 2, 4],
      softColors: [0, 1, 3],
      'painter.hueDriftWeight': [4, 12],
    },
  },
  photo: {
    preset: 'photo',
    parameters: {
      shading: ['none', 'dots', 'mix'],
      saturation: [100, 108],
      contrast: [100, 112],
      smoothing: [0, 2, 3],
      cleanStray: [1, 3],
      ditherStrength: [70, 100, 130],
      'mix.contrastPenalty': [0.1, 0.25, 0.6],
    },
  },
  // flags and emblems
  flag: {
    preset: 'flat',
    parameters: {
      method: ['flat', 'painted'],
      saturation: [100, 110, 120],
      brightness: [94, 100, 106],
      softColors: [0, 2],
    },
  },
  // things on a transparent background
  cutout: {
    preset: 'draw',
    promotes: false, // "art" owns this preset
    parameters: {
      shading: ['none', 'dots', 'mix'],
      saturation: [100, 110],
      autoStroke: [0, 1],
      detail: [1, 3, 6],
      cleanStray: [1, 2, 4],
    },
  },
  art: {
    preset: 'draw',
    parameters: {
      shading: ['none', 'dots', 'mix'],
      saturation: [100, 110],
      brightness: [100, 108],
      detail: [1, 3, 6],
      cleanStray: [1, 2, 4],
      evenAreas: [0, 2, 5],
    },
  },
}
