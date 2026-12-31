/** Types of the app (the engine's are in `engine/types.ts`). */
import type { Indices, Pixels, Settings, Shading } from './engine/types'
import type { Step } from './state'

/** A position `[x, y]`. */
export type Cell = [number, number]

/** An image enlarged from pixel art, at its true size. */
export interface PixelArt {
  w: number
  h: number
  /** size of each square in the enlarged image */
  g: number
  c: HTMLCanvasElement
}

/** The image being converted, with its pixel-art version when it has one. */
export type SourceImage = HTMLImageElement & {
  pix?: PixelArt | null
  /**
   * The width that counts as the image's own size, when its pixel width doesn't say it:
   * a vector image is drawn much larger than it really is.
   */
  referenceWidth?: number
}

/** What dithering needs, in palette indices. */
export interface Conversion {
  paletteIds: number[]
  source: Pixels
  shading: Shading | null
  blendColor: Indices
  blendAmount: Uint8Array
  /** false when the engine gave no second colours: dithering then finds its own */
  hasBlend: boolean
}

export interface Preset {
  id: string
  name: string
  icon: string
  /** null for "auto", which picks another preset */
  settings: Settings | null
}

export interface SavedStyle {
  id: string
  name: string
  s: Settings
}

export interface Game {
  name: string
  hex: string[]
  /** how many of the first colours need no purchase */
  free?: number
  /** seconds between two pixels */
  cool: number
}

export interface Project {
  app: string
  game: string
  owned: number[]
  width: number
  settings: Record<string, unknown>
  edits: [number, number][]
  mask?: [number, number][]
  image: string
  referenceWidth?: number
}

/** The state before a crop, to undo it. */
export interface Snapshot {
  image: SourceImage
  width: number
  edits: Map<number, number>
  ditherMask: Uint8Array | undefined
  undoStack: Step[]
  redoStack: Step[]
  settings: Settings
  styleId: string
}

/** How an image is converted, see conversionPath() in convert/job.ts. */
export type ConversionPath =
  'filter' | 'regions' | 'zones' | 'pixelArt' | 'flat' | 'mosaic' | 'faithful'

/** A way of converting an image, shown as a card. */
export type Method = 'painted' | 'smooth' | 'mosaic' | 'flat'
