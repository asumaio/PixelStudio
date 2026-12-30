/** Keeps the inputs of the side panel and the settings in step. */

import { schedule } from '../convert/convert'
import { ARTIST_PATTERNS } from '../dither/patterns'
import { state } from '../state'
import { $, all, showSliderValue } from '../ui/dom'
import { FILTER_ONLY, MOSAIC_SLIDERS } from './presets'
import { markStyle } from './style-cards'

// show the current dithering settings in the interface
export function syncDitherControls() {
  const artist = !!ARTIST_PATTERNS[state.settings.pattern]
  $('dith').checked = !!state.settings.dither
  $('dcolor').value = String(state.settings.ditherColor)
  $('algo').value = String(state.settings.colorMatching)
  $('fSolid').classList.toggle('on', !state.settings.dither)
  $('fArt').classList.toggle('on', !!state.settings.dither && artist)
  $('fDots').classList.toggle('on', !!state.settings.dither && !artist)
  $('pattern').value = String(state.settings.pattern)
  $('dstr').value = String(state.settings.ditherStrength)
  showSliderValue('dstr')
}

// show all current settings in the interface
export function syncControls() {
  syncDitherControls()
  all<HTMLInputElement>('[data-setting]').forEach((input) => {
    const value = state.settings[input.dataset.setting]
    if (input.type === 'checkbox') {
      input.checked = !!value
    } else {
      input.value = value
      input.previousElementSibling.textContent = value
    }
  })
  const mosaic = state.settings.mode === 'mosaic'
  const zones = !!state.settings.paintZones && state.settings.mode !== 'flat'
  all<HTMLInputElement>('input[type="range"][data-setting]').forEach((input) => {
    const key = input.dataset.setting
    input.closest('label').hidden = mosaic
      ? !MOSAIC_SLIDERS.includes(key)
      : zones && FILTER_ONLY.includes(key)
  })
  const flatBackground = document.querySelector('[data-setting="flatBackground"]')
  flatBackground.closest('label').hidden = mosaic || zones
  $('algo').closest('label').hidden = mosaic
  $('bcolor').value = state.settings.borderColor
  $('flatk').checked = state.settings.mode === 'flat'
}

// the person changed something by hand: no style is selected any more
export function customized() {
  state.styleId = ''
  markStyle()
  schedule()
}
