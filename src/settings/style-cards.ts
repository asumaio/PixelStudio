/** Built-in and personal styles. */

import { schedule } from '../convert/convert'
import { updateThumbnails } from '../convert/thumbnails'
import { ARTIST_PATTERNS } from '../dither/patterns'
import { state } from '../state'
import { store } from '../storage/local-store'
import { $, all } from '../ui/dom'
import { icon } from '../ui/icons'
import { syncControls } from './controls'
import { PRESETS } from './presets'
import { readSettings, withDefaults } from './settings'

export function styleSettings(id: string) {
  if (id === 'auto') {
    const preset = PRESETS.find((p) => p.id === state.autoStyleId)!.settings!
    return { ...preset, ...(state.autoNeedsFilters ? { paintZones: 0 } : {}) }
  }
  return PRESETS.find((p) => p.id === id)?.settings || state.myStyles.find((m) => m.id === id)?.s
}

// a style's settings, keeping what the person chose apart from the style
export function withKeptChoices(style) {
  const result = withDefaults(style)
  result.colorMatching = state.settings.colorMatching
  result.ditherColor = state.settings.ditherColor
  const stylePattern = result.dither && !ARTIST_PATTERNS[result.pattern]
  if (state.chosenFinish && !stylePattern) Object.assign(result, state.chosenFinish)
  return result
}

export function rememberFinish() {
  const { dither, pattern, ditherStrength } = state.settings
  state.chosenFinish = { dither, pattern, ditherStrength }
}

export function useStyle(id: string) {
  state.styleId = id
  state.settings = withKeptChoices(styleSettings(id))
  syncControls()
  markStyle()
  schedule()
}

export function markStyle() {
  all('.card').forEach((card) => card.classList.toggle('on', card.dataset.id === state.styleId))
}

export function renderStyleCards() {
  const card = (id: string, iconName: string, deletable?: boolean) =>
    `<div class="card" data-id="${id}"><canvas width="150" height="100"></canvas><span>${icon(iconName)}<em></em></span>${deletable ? `<button type="button" class="del" title="Delete">${icon('trash')}</button>` : ''}</div>`
  $('presets').innerHTML = PRESETS.map((p) => card(p.id, p.icon)).join('')
  $('mine').innerHTML = state.myStyles.map((m) => card(m.id, 'star', true)).join('')
  // names are set as text, never as HTML: they can come from imported files
  all('#presets .card').forEach((c, i) => (c.querySelector('em').textContent = PRESETS[i].name))
  all('#mine .card').forEach((c, i) => (c.querySelector('em').textContent = state.myStyles[i].name))
  markStyle()
}

// styles are saved as { id, name, s: settings }
export function addStyles(list: any[]) {
  for (const style of list) {
    if (style && typeof style.name === 'string' && style.s) {
      state.myStyles.push({
        id: `m${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
        name: style.name.slice(0, 30),
        s: readSettings(style.s),
      })
    }
  }
  store.set('styles', state.myStyles)
  renderStyleCards()
  updateThumbnails()
}
