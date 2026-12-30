/** Keeps the inputs of the side panel and the settings in step. */

import { schedule } from '../convert/convert'
import { ARTIST_PATTERNS } from '../dither/patterns'
import { state } from '../state'
import { $, all, showSliderValue } from '../ui/dom'
import { markStyle } from './style-cards'
import { updateControlVisibility } from './visibility'

// show the current dithering settings in the interface
export function syncDitherControls() {
  const artist = !!ARTIST_PATTERNS[state.settings.pattern]
  $('dcolor').value = String(state.settings.ditherColor)
  $('dplace').value = String(state.settings.ditherPlacement)
  $('algo').value = String(state.settings.colorMatching)
  $('fSolid').classList.toggle('on', !state.settings.dither)
  $('fArt').classList.toggle('on', !!state.settings.dither && artist)
  $('fDots').classList.toggle('on', !!state.settings.dither && !artist)
  $('pattern').value = String(state.settings.pattern)
  $('dstr').value = String(state.settings.ditherStrength)
  showSliderValue('dstr')
  // each shading lists only its own patterns
  for (const group of all<HTMLOptGroupElement>('#pattern optgroup')) {
    group.hidden = group.disabled = (group.label === 'Transitions') !== artist
  }
  $('dotOptions').hidden = !state.settings.dither
  $('shadingHint').textContent = !state.settings.dither
    ? 'Solid colours only. Cleanest, easiest to paint.'
    : artist
      ? 'Dot patterns only where one colour turns into another.'
      : 'Dots wherever a mix gets closer to the original. Good for photos.'
  updateControlVisibility()
  markStyle()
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
  $('bcolor').value = state.settings.borderColor
}

// the person changed something by hand: the style stays selected, marked as modified
export function customized() {
  markStyle()
  updateControlVisibility()
  schedule()
}
