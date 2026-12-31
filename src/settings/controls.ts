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
  $('reduceMatching').value = state.settings.reduceMatching
  $<HTMLInputElement>('dserpentine').checked = !!state.settings.serpentine
  $('fSolid').classList.toggle('on', !state.settings.dither)
  // dots only in gradients: the artist patterns, or a pattern kept to the smooth areas
  const gradients = artist || state.settings.ditherPlacement === 'smooth'
  $('fArt').classList.toggle('on', !!state.settings.dither && gradients)
  $('fDots').classList.toggle('on', !!state.settings.dither && !gradients)
  $('pattern').value = String(state.settings.pattern)
  $('dstr').value = String(state.settings.ditherStrength)
  showSliderValue('dstr')
  // each shading lists only its own patterns
  for (const group of all<HTMLOptGroupElement>('#pattern optgroup')) {
    group.hidden = group.disabled = group.hasAttribute('data-artist') !== artist
  }
  $('dotOptions').hidden = !state.settings.dither
  // reducing only has no dots; the dithered conversion is never without them
  $('dotsSection').hidden = state.settings.mode === 'faithful' && !state.settings.dither
  $('fSolid').hidden = state.settings.mode === 'faithful'
  $('dotsState').textContent = !state.settings.dither
    ? 'Off'
    : gradients
      ? 'In gradients'
      : 'Whole image'
  $('shadingHint').textContent = !state.settings.dither
    ? 'Solid colours only. Cleanest, easiest to paint.'
    : gradients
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
