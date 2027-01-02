/** Types shared between the engine and the app. */

/** A colour as `[red, green, blue]`, 0..255. */
export type Rgb = [number, number, number]

/** A colour in OKLab: `[lightness 0..1, green-red, blue-yellow]`. */
export type Lab = number[]

/** RGBA pixels, four bytes per pixel. */
export type Pixels = Uint8ClampedArray

/** One palette index per pixel; `-1` means empty. */
export type Indices = Int16Array

/** Everything the person can change. Saved with styles and projects. */
export interface Settings {
  mode: string
  paintZones: number
  evenAreas: number
  smoothing: number
  cleanStray: number
  outlines: number
  cleanStroke: number
  autoStroke: number
  fineLines: number
  openShadows: number
  detail: number
  softColors: number
  saturation: number
  contrast: number
  brightness: number
  grayscale: number
  removeBackground: number
  border: number
  borderColor: string
  blackWhite: number
  flatBackground: number
  dither: number
  pattern: string
  ditherStrength: number
  ditherColor: string
  ditherPlacement: string
  colorMatching: string
  /** How "Reduce only" measures which paint is closest, see MATCH_METHODS. */
  reduceMatching: string
  /** Error diffusion alternates direction on every row. */
  serpentine: number
  hue: number
  sharpen: number
  blur: number
  curveShadows: number
  curveMidtones: number
  curveHighlights: number
}

/** The settings plus the values derived from the image. */
export interface EngineOptions extends Settings {
  lightnessWeight: number
  chromaWeight: number
  isFlat: boolean
  isPixelArt: boolean
  /** Pixel art converted at its true size is scaled back to this. */
  outputSize: number[] | null
  shade: boolean
  shadeStrength: number
  /** Engine pixels per source image pixel. */
  upscale: number
  /** Result pixels per source image pixel. */
  sizeRatio: number
}

export interface ConvertRequest {
  /** The image drawn at `width * scale` by `height * scale`. */
  pixels: Pixels
  width: number
  height: number
  scale: number
  palette: Rgb[]
  options: EngineOptions
}

/** Per pixel: `level`/8 of colour `secondary` mixed into colour `primary`. */
export interface Shading {
  primary: Indices
  secondary: Indices
  level: Uint8Array
}

export interface ConvertResult {
  indices: Indices
  /** RGBA at the final size, before colours were chosen. */
  source: Pixels
  width: number
  height: number
  shading: Shading | null
  /** Second colour dithering may mix into each pixel (`-1` none, `-2` stroke). */
  blendColor?: Indices
  /** How much of it, 0..255. */
  blendAmount?: Uint8Array
}

/** Scores how bad it is to paint `paint` where the image has `wanted`; lower is better. */
export type ColorMatch = (wanted: Lab, paint: Lab) => number
