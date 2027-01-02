/**
 * While an area is selected, the Style and Adjust panels work on that area only. state.settings then holds
 * the area's settings, and those of the whole image are kept aside until the selection ends.
 */
import { syncControls } from '../settings/controls'
import { state } from '../state'
import { $ } from '../ui/dom'
import { panelNote } from '../ui/panels'

// the settings of the whole image, also while an area is selected
export const imageSettings = () => state.imageKept?.settings ?? state.settings

export function openArea() {
  state.imageKept = { settings: state.settings, styleId: state.styleId }
  state.settings = { ...state.settings }
  showArea()
}

export function closeArea() {
  if (!state.imageKept) return
  clearTimeout(state.areaTimer)
  state.settings = state.imageKept.settings
  state.styleId = state.imageKept.styleId
  state.imageKept = null
  showArea()
}

// size, background and border belong to the whole image: they are hidden meanwhile
function showArea() {
  const area = !!state.imageKept
  $('areaBar').hidden = !area
  $('sizeSection').hidden = area
  $('sizeArea').hidden = !area
  $('areaHint').hidden = area
  panelNote('adjust', area ? 'Selected area' : 'Whole image')
  $('dotFold').hidden = area
  $('fDots').textContent = area ? 'Whole area' : 'Whole image'
  syncControls()
}
