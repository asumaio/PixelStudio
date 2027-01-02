/**
 * The state shared by the whole app.
 *
 * The artwork is a grid of `artWidth` x `artHeight` pixels stored as flat arrays:
 * pixel `i` is at `x = i % artWidth`, `y = (i / artWidth) | 0`. Values are palette indices, -1 = empty.
 */
import type { Indices, Rgb, Settings } from '../engine/types'
import { lastPalette } from './palette/games'
import { PRESETS } from './settings/presets'
import { store } from './storage/local-store'
import type { Cell, Conversion, SavedStyle, Snapshot, SourceImage } from './types'

/** pixel -> colour (undefined = no edit), one undo step */
export type Changes = Map<number, number | undefined>
/** One undo step: the previous value of every pixel and dot area it changed. */
export interface Step {
  pixels: Changes
  dots: Map<number, number>
}

export const state = {
  // palette
  gameId: lastPalette(),
  paletteHex: [] as string[],
  paletteRgb: [] as Rgb[],
  ownedColors: new Set<number>(),

  // settings and styles
  settings: { ...PRESETS[2].settings } as Settings,
  styleId: 'auto',
  /** the style "auto" stands for with the current image */
  autoStyleId: 'draw',
  alreadyConverted: false,
  /** busy or dark drawing: don't paint by zones */
  autoNeedsFilters: false,
  myStyles: (store.get('styles') || []) as SavedStyle[],
  /** dithering chosen by the person; without a choice the style's applies */

  // images
  originalImage: null as SourceImage | null,
  /** what is being converted: the original or a crop of it */
  sourceImage: null as SourceImage | null,
  /** called once after the next conversion */
  onConverted: null as (() => void) | null,

  // conversion result
  artWidth: 0,
  artHeight: 0,
  /** solid colours from the engine */
  converted: null as Indices | null,
  /** extra data from the engine, used for dithering */
  conversion: null as Conversion | null,
  /** `converted` plus dithering */
  rendered: null as Indices | null,
  conversionTimer: 0,
  thumbnailTimer: 0,
  thumbnailRun: 0,
  autosaveTimer: 0,

  // hand editing
  /** colour painted by hand, on top of `rendered` */
  edits: new Map<number, number>(),
  undoStack: [] as Step[],
  redoStack: [] as Step[],
  currentStroke: null as Step | null,
  /** per pixel: 0 follows the switch, 1 always dotted, 2 never dotted */
  ditherMask: null as Uint8Array | null,
  cropPast: [] as Snapshot[],
  cropNext: [] as Snapshot[],

  // tools
  tool: 'pan',
  currentColor: 0,
  brushSize: 1,
  brushAddsDots: true,
  mirrorMode: false,
  /** fill replaces the colour everywhere */
  wholeImage: false,
  filledShapes: false,
  /** pixels a shape tool is about to paint */
  preview: null as Set<number> | null,
  selection: null as Uint8Array | null,
  /** adjustments applied so far to the selected area */
  // the whole image's settings and style, while the panel works on a selected area
  imageKept: null as { settings: Settings; styleId: string } | null,
  areaTimer: 0,
  textX: 0,
  textY: 0,

  // pointer gestures
  spaceHeld: false,
  panDrag: null as Cell | null,
  dragStart: null as Cell | null,
  textDrag: null as Cell | null,
  selectionDrag: null as [Cell, Cell] | null,
  lassoPoints: null as Cell[] | null,
  cropBox: null as [Cell, Cell] | null,
  lastDab: null as Cell | null,
  lastCell: null as Cell | null,
  draggingSplit: false,

  // view
  /** the artwork follows the size of the canvas until the person zooms or moves it */
  fitted: true,
  zoom: 1,
  panX: 0,
  panY: 0,
  highlightedColor: -1,
  /** original and result side by side */
  showSplit: false,
  splitAt: 0.5,
  showOriginal: false,
  showGrid: true,
  statsTimer: 0,
}
