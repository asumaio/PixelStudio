/** Hides the controls that would change nothing with the current image and settings. */

import { conversionPath, targetSize } from '../convert/job'
import { ARTIST_PATTERNS, DIFFUSION_KERNELS } from '../dither/patterns'
import { state } from '../state'
import { $, all } from '../ui/dom'
import { hasFlatBackground } from './background-check'
import { drawCurve } from './curve'
import { SLIDERS_BY_PATH } from './presets'

export const currentPath = () =>
  conversionPath(state.sourceImage ? targetSize()[0] : 0, state.settings)

// below this width no image tested had enough colours for "Keep details" to matter
const DETAIL_MIN_WIDTH = 300

// sliders of this path that the other settings leave with nothing to do
function uselessSliders(path: string) {
  const { grayscale, blackWhite } = state.settings
  const useless: string[] = []
  // greys have no saturation, and no soft colours to keep
  if (grayscale >= 100) useless.push('saturation', 'softColors')
  // black and white only: no stray shades to merge and no outline colour to choose
  if (blackWhite) useless.push('cleanStray', 'outlines')
  if (path === 'zones' && state.sourceImage && targetSize()[0] < DETAIL_MIN_WIDTH) {
    useless.push('detail')
  }
  return useless
}

function show(element: Element, visible: boolean) {
  element.closest('label').hidden = !visible
}

export function updateControlVisibility() {
  const path = currentPath()
  const useless = uselessSliders(path)
  all<HTMLInputElement>('input[type="range"][data-setting]').forEach((input) => {
    const setting = input.dataset.setting
    show(input, SLIDERS_BY_PATH[path].includes(setting) && !useless.includes(setting))
  })
  // a border goes around the shapes: it needs something transparent next to them
  const { border, removeBackground } = state.settings
  const transparent = removeBackground || border || state.converted?.some((color) => color < 0)
  show(document.querySelector('[data-setting="border"]'), !!transparent)
  show($('bcolor'), !!border)
  show(
    document.querySelector('[data-setting="flatBackground"]'),
    path === 'filter' && (!!state.settings.flatBackground || hasFlatBackground()),
  )
  // background removal and border are chosen for the whole image
  const area = !!state.imageKept
  show(document.querySelector('[data-setting="removeBackground"]'), !area)
  if (area) {
    for (const element of [
      '[data-setting="border"]',
      '#bcolor',
      '[data-setting="flatBackground"]',
    ]) {
      show(document.querySelector(element), false)
    }
  }
  // these two paths choose colours by their own rule
  show($('algo'), path !== 'mosaic' && path !== 'faithful')
  show($('reduceMatching'), path === 'faithful')
  // artist patterns are drawn during the conversion, and true-size pixel art has none to adjust
  const pattern = state.settings.pattern
  const artist = !!ARTIST_PATTERNS[pattern]
  show($('dstr'), !artist || path !== 'pixelArt')
  // the soft dot patterns already choose their own places
  show($('dplace'), !artist)
  // the chosen dot colour: artist patterns use it in the areas painted with the brush, ordered
  // patterns everywhere, diffusion never
  show(
    $('dcolor'),
    artist ? !!state.ditherMask?.includes(1) : !DIFFUSION_KERNELS[pattern] && pattern !== 'mixing',
  )
  show($('dserpentine'), !!DIFFUSION_KERNELS[pattern])
  $('dcolorName').textContent = artist ? 'Dot colour in painted areas' : 'Dot colour'
  // a group with nothing to adjust goes away with its title
  drawCurve()
  for (const group of all('#fine section')) {
    group.hidden = !group.querySelector('label:not([hidden])')
  }
}
