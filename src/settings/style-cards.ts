/**
 * The conversion method (four cards) and, inside it, the preset: a named set of values.
 * "Automatic" picks both from the image. Personal presets are saved as styles.
 */

import { schedule } from '../convert/convert'
import { updateThumbnails } from '../convert/thumbnails'
import type { Settings } from '../engine/types'
import { state } from '../state'
import { store } from '../storage/local-store'
import type { Method } from '../types'
import { $, all } from '../ui/dom'
import { syncControls } from './controls'
import { METHODS, PRESETS } from './presets'
import { readSettings, withDefaults } from './settings'

export function methodOf(settings: Settings): Method {
  if (settings.mode === 'flat') return 'flat'
  if (settings.mode === 'mosaic') return 'mosaic'
  return settings.paintZones ? 'painted' : 'smooth'
}

export function styleSettings(id: string) {
  if (id === 'auto') {
    const preset = PRESETS.find((p) => p.id === state.autoStyleId)!.settings!
    return { ...preset, ...(state.autoNeedsFilters ? { paintZones: 0 } : {}) }
  }
  return PRESETS.find((p) => p.id === id)?.settings || state.myStyles.find((m) => m.id === id)?.s
}

const styleName = (id: string) =>
  PRESETS.find((p) => p.id === id)?.name || state.myStyles.find((m) => m.id === id)?.name || ''

// a style's settings, keeping what belongs to the person and not to the style
export function withKeptChoices(style) {
  const result = withDefaults(style)
  result.colorMatching = state.settings.colorMatching
  result.ditherColor = state.settings.ditherColor
  return result
}

// the values the current style started with, or null when there is nothing to compare to
function originalSettings() {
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
  syncControls()
  updateThumbnails()
  schedule()
}

// switching method starts from its first preset
export function useMethod(method: Method) {
  if (method !== methodOf(state.settings)) useStyle(METHODS[method].presets[0])
}

// the style a method card previews: the one in use, or the method's first
export function previewStyle(method: Method) {
  const inUse = method === methodOf(state.settings) && styleSettings(state.styleId)
  return inUse ? state.styleId : METHODS[method].presets[0]
}

function option(value: string, text: string) {
  const element = document.createElement('option')
  element.value = value
  element.textContent = text // names can come from imported files: never as HTML
  return element
}

function group(label: string, options: HTMLOptionElement[]) {
  const element = document.createElement('optgroup')
  element.label = label
  element.append(...options)
  return element
}

// the list holds the presets of the current method, and says what is in use
function renderPresetList(method: Method, modified: boolean) {
  const builtIn = METHODS[method].presets.map((id) => option(id, styleName(id)))
  const mine = state.myStyles
    .filter((m) => methodOf(withDefaults(m.s)) === method)
    .map((m) => option(m.id, m.name))
  const items: HTMLElement[] = [group(METHODS[method].name, builtIn)]
  if (mine.length) items.push(group('My presets', mine))

  let current = state.styleId
  const basedOn = current === 'auto' ? styleName(state.autoStyleId) : styleName(current)
  if (modified || !current) {
    current = 'custom'
    items.unshift(option(current, modified ? `Custom (based on ${basedOn})` : 'Custom'))
  } else if (current === 'auto') {
    items.unshift(option(current, `${basedOn} (automatic)`))
  }
  const list = $<HTMLSelectElement>('preset')
  list.replaceChildren(...items)
  list.value = current
  $('resetStyle').textContent = `Reset to ${basedOn}`
}

// marks every value that differs from the preset
function markChanges() {
  const original = originalSettings()
  const changed = (key: string) => !!original && original[key] !== state.settings[key]
  all<HTMLInputElement>('#fine [data-setting]').forEach((input) => {
    input.closest('label').classList.toggle('changed', changed(input.dataset.setting))
  })
  $('bcolor').closest('label').classList.toggle('changed', changed('borderColor'))
  $('shadingTitle').classList.toggle(
    'changed',
    ['dither', 'pattern', 'ditherStrength'].some(changed),
  )
  for (const fold of all('#fine details')) {
    const count = fold.querySelectorAll('label.changed').length
    fold.querySelector('mark').textContent = count ? `${count} changed` : ''
  }
}

// shows the method and preset in use, and what was changed
export function markStyle() {
  const method = methodOf(state.settings)
  const modified = isModified()
  all('#methods .card').forEach((card) =>
    card.classList.toggle('on', card.dataset.method === method),
  )
  $('autoStyle').classList.toggle('on', state.styleId === 'auto' && !modified)
  renderPresetList(method, modified)
  $('presetActions').hidden = !modified
  $('delStyle').hidden = !state.myStyles.some((m) => m.id === state.styleId)
  markChanges()
}

export function renderStyleCards() {
  $('methods').innerHTML = Object.entries(METHODS)
    .map(
      ([id, method]) =>
        `<div class="card" data-method="${id}"><canvas width="150" height="112"></canvas><span>${method.name}</span><small>${method.hint}</small></div>`,
    )
    .join('')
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
  markStyle()
  return id
}

export function deleteStyle(id: string) {
  state.myStyles = state.myStyles.filter((m) => m.id !== id)
  store.set('styles', state.myStyles)
  if (state.styleId === id) state.styleId = ''
  markStyle()
}
