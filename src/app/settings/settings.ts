/** Settings, their defaults and compatibility with saved files. */

// Settings, built-in styles and the "Adjust" sliders.
const DEFAULT_SETTINGS = {
  mode: 'filter', // 'filter', 'flat' (flags and logos), 'mosaic' or 'faithful'
  paintZones: 0, // 1 = paint by zones, like by hand
  evenAreas: 3,
  smoothing: 1,
  cleanStray: 1,
  outlines: 0,
  cleanStroke: 0,
  autoStroke: 0, // clean stroke automatically on small drawings
  fineLines: 0,
  openShadows: 0,
  detail: 0,
  softColors: 2,
  saturation: 100,
  contrast: 100,
  brightness: 100,
  grayscale: 0,
  removeBackground: 0,
  border: 0,
  borderColor: 'white',
  blackWhite: 0,
  flatBackground: 0,
  dither: 0,
  pattern: 'bayer4',
  ditherStrength: 100,
  ditherColor: 'auto',
  ditherPlacement: 'all', // 'all' or 'smooth': where classic patterns go
  colorMatching: 'balanced',
  reduceMatching: 'accurate',
  serpentine: 0,
  hue: 0, // degrees
  sharpen: 0,
  blur: 0,
  curveShadows: 0, // -50..50, how far the tone curve moves at each of its three points
  curveMidtones: 0,
  curveHighlights: 0,
}

// styles and projects saved by older versions use these short names
const LEGACY_SETTING_NAMES = {
  eng: 'paintZones',
  u: 'evenAreas',
  s: 'smoothing',
  c: 'cleanStray',
  o: 'outlines',
  ink: 'cleanStroke',
  fine: 'autoStroke',
  ln: 'fineLines',
  lift: 'openShadows',
  det: 'detail',
  soft: 'softColors',
  sat: 'saturation',
  con: 'contrast',
  bri: 'brightness',
  gray: 'grayscale',
  rmbg: 'removeBackground',
  bcolor: 'borderColor',
  bw: 'blackWhite',
  flatbg: 'flatBackground',
  dith: 'dither',
  dstr: 'ditherStrength',
  dcolor: 'ditherColor',
  algo: 'colorMatching',
}

// settings read from a file: only known names with the right type
export function readSettings(saved) {
  const result = { ...DEFAULT_SETTINGS }
  for (const key in saved) {
    const name = LEGACY_SETTING_NAMES[key] || key
    if (name in DEFAULT_SETTINGS && typeof saved[key] === typeof DEFAULT_SETTINGS[name]) {
      result[name] = saved[key]
    }
  }
  return result
}

// how much lightness and colour count when choosing paints: [lightness, chroma]
export const COLOR_ALGORITHMS = { balanced: [0.7, 2], light: [3, 1], hue: [0.3, 4], plain: [1, 1] }

export const withDefaults = (changes) => ({ ...DEFAULT_SETTINGS, ...changes })
