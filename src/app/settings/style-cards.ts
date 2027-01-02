/**
 * The styles: named sets of values, each shown with a preview. "Automatic" picks one from
 * the image. Personal presets are saved next to them.
 */

import { schedule } from '../convert/convert'
import { updateThumbnails } from '../convert/thumbnails'
import { state } from '../state'
import { store } from '../storage/local-store'
import { $, all } from '../ui/dom'
import { panelNote } from '../ui/panels'
import { syncControls } from './controls'
import { PRESETS, STYLE_GROUPS, STYLE_HINTS } from './presets'
import { readSettings, withDefaults } from './settings'

export function styleSettings(id: string) {
  if (id === 'auto') {
    const preset = PRESETS.find((p) => p.id === state.autoStyleId)!.settings!
    return { ...preset, ...(state.autoNeedsFilters ? { paintZones: 0 } : {}) }
  }
  return PRESETS.find((p) => p.id === id)?.settings || state.myStyles.find((m) => m.id === id)?.s
}

const styleName = (id: string) =>
  PRESETS.find((p) => p.id === id)?.name || state.myStyles.find((m) => m.id === id)?.name || ''

// what the Dots group changes
export const DOT_SETTINGS = ['dither', 'pattern', 'ditherStrength', 'ditherPlacement', 'serpentine']

// a style's settings, keeping what belongs to the person and not to the style
export function withKeptChoices(style) {
  const result = withDefaults(style)
  result.colorMatching = state.settings.colorMatching
  result.ditherColor = state.settings.ditherColor
  result.reduceMatching = state.settings.reduceMatching
  return result
}

// the values the current style started with, or null when there is nothing to compare to
export function originalSettings() {
  const style = state.sourceImage && state.styleId && styleSettings(state.styleId)
  return style ? withKeptChoices(style) : null
}

// was anything changed by hand since the style was picked?
export function isModified() {
  const original = originalSettings()
  return !!original && Object.keys(original).some((key) => original[key] !== state.settings[key])
}

export function useStyle(id: string) {
  state.styleId = id
  state.settings = withKeptChoices(styleSettings(id))
  // dots are the point of this style: show their controls
  $<HTMLDetailsElement>('dotsSection').open = id === 'dithered'
  syncControls()
  schedule()
}

// what a folded group says about itself: the changed value, how many there are, or nothing special
function groupState(changed: HTMLElement[]) {
  if (changed.length > 1) return `${changed.length} changed`
  if (!changed.length) return 'Default'
  const [label] = changed
  const control = label.querySelector<HTMLInputElement>('input, select')
  const value = control.type === 'checkbox' ? (control.checked ? 'on' : 'off') : control.value
  return `${label.dataset.name}: ${value}`
}

// marks every value that differs from the style
function markChanges() {
  const original = originalSettings()
  const changed = (key: string) => !!original && original[key] !== state.settings[key]
  for (const input of all<HTMLInputElement>('#fine [data-setting]')) {
    input.closest('label').classList.toggle('changed', changed(input.dataset.setting))
  }
  $('bcolor').closest('label').classList.toggle('changed', changed('borderColor'))
  $('shadingTitle').classList.toggle('changed', DOT_SETTINGS.some(changed))
  $('resetDots').hidden = !DOT_SETTINGS.some(changed)
  for (const group of all('#fine .group')) {
    const labels = [...group.querySelectorAll<HTMLElement>('label.changed')]
    group.querySelector('mark').textContent = groupState(labels)
    group.querySelector<HTMLElement>('.reset').hidden = !labels.length
  }
}

// shows the style in use, and what was changed
export function markStyle() {
  const modified = isModified()
  all('.card').forEach((card) => {
    const on = card.dataset.style === state.styleId
    card.classList.toggle('on', on)
    card.classList.toggle('modified', on && modified)
    card.setAttribute('aria-pressed', String(on))
  })
  const id = state.styleId
  panelNote('style', state.sourceImage ? styleName(id) || 'Custom' : '')
  $('styleHint').textContent =
    id === 'auto' && state.sourceImage
      ? `Automatic chose: ${styleName(state.autoStyleId)}.`
      : (STYLE_HINTS[id] ?? (id ? 'Your style.' : 'Custom settings.'))
  $('resetStyle').textContent = `Reset ${styleName(id)}`
  $('presetActions').hidden = !modified
  $('delStyle').hidden = !state.myStyles.some((m) => m.id === id)
  const reduceOnly = id === 'crisp' && !modified
  $('convertedNote').hidden = !(state.alreadyConverted && reduceOnly)
  markChanges()
}

// one card per style, with a preview of this image; names can come from imported files
function card(id: string) {
  const element = document.createElement('button')
  element.type = 'button'
  element.className = 'card'
  element.dataset.style = id
  element.title = STYLE_HINTS[id] ?? ''
  const canvas = document.createElement('canvas')
  canvas.width = 150
  canvas.height = 112
  const name = document.createElement('span')
  name.textContent = styleName(id)
  const edited = document.createElement('mark')
  edited.textContent = 'edited'
  name.append(edited)
  element.append(canvas, name)
  return element
}

function grid(ids: string[]) {
  const element = document.createElement('div')
  element.className = 'cards'
  element.append(...ids.map(card))
  return element
}

function title(text: string) {
  const element = document.createElement('h3')
  element.textContent = text
  return element
}

export function renderStyleCards() {
  $('styles').replaceChildren(...STYLE_GROUPS.flatMap(([name, ids]) => [title(name), grid(ids)]))
  $('myStyles').replaceChildren(...state.myStyles.map((m) => card(m.id)))
  $('expStyle').disabled = !state.myStyles.length
  markStyle()
}

// styles are saved as { id, name, s: settings }; returns the id of the last one added
export function addStyles(list: any[]) {
  let id = ''
  for (const style of list) {
    if (style && typeof style.name === 'string' && style.s) {
      id = `m${Date.now()}${Math.random().toString(36).slice(2, 6)}`
      state.myStyles.push({ id, name: style.name.slice(0, 30), s: readSettings(style.s) })
    }
  }
  store.set('styles', state.myStyles)
  renderStyleCards()
  updateThumbnails()
  return id
}

export function deleteStyle(id: string) {
  state.myStyles = state.myStyles.filter((m) => m.id !== id)
  store.set('styles', state.myStyles)
  if (state.styleId === id) state.styleId = ''
  renderStyleCards()
  updateThumbnails()
}
