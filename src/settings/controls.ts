/** Keeps the inputs of the side panel and the settings in step. */

import { schedule } from '../convert/convert'
import { ARTIST_PATTERNS } from '../dither/patterns'
import { state } from '../state'
import { $, all, showSliderValue } from '../ui/dom'
import { FILTER_ONLY } from './presets'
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
  for (const key of FILTER_ONLY) {
    const input = document.querySelector(`[data-setting="${key}"]`)
    if (input)
      input.closest('label').hidden = !!state.settings.paintZones && state.settings.mode !== 'flat'
  }
  $('bcolor').value = state.settings.borderColor
  $('flatk').checked = state.settings.mode === 'flat'
}

// the person changed something by hand: no style is selected any more
export function customized() {
  state.styleId = ''
  markStyle()
  schedule()
}
