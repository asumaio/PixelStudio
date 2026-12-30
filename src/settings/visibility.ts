/** Hides the controls that would change nothing with the current image and settings. */

import { conversionPath, targetSize } from '../convert/job'
import { ARTIST_PATTERNS } from '../dither/patterns'
import { state } from '../state'
import { $, all } from '../ui/dom'
import { SLIDERS_BY_PATH } from './presets'

export const currentPath = () =>
  conversionPath(state.sourceImage ? targetSize()[0] : 0, state.settings)

function show(element: Element, visible: boolean) {
  element.closest('label').hidden = !visible
}

export function updateControlVisibility() {
  const path = currentPath()
  all<HTMLInputElement>('input[type="range"][data-setting]').forEach((input) => {
    show(input, SLIDERS_BY_PATH[path].includes(input.dataset.setting))
  })
  // a border goes around the shapes: it needs something transparent next to them
  const { border, removeBackground } = state.settings
  const transparent = removeBackground || border || state.converted?.some((color) => color < 0)
  show(document.querySelector('[data-setting="border"]'), !!transparent)
  show($('bcolor'), !!border)
  show(document.querySelector('[data-setting="flatBackground"]'), path === 'filter')
  // these two paths choose colours by their own rule
  show($('algo'), path !== 'mosaic' && path !== 'faithful')
  // artist patterns are drawn during the conversion, and true-size pixel art has none to adjust
  const artist = !!ARTIST_PATTERNS[state.settings.pattern]
  show($('dstr'), !artist || path !== 'pixelArt')
  // the soft dot patterns already choose their own places
  show($('dplace'), !artist)
  // with artist patterns the chosen dot colour only reaches the areas painted with the brush
  $('dcolorName').textContent = artist ? 'Dot colour in painted areas' : 'Dot colour'
  // a group with nothing to adjust goes away with its title
  for (const group of all('#fine section')) {
    group.hidden = !group.querySelector('label:not([hidden])')
  }
}
