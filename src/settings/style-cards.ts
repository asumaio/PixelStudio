/** Built-in and personal styles. */

import { schedule } from '../convert/convert'
import { updateThumbnails } from '../convert/thumbnails'
import { state } from '../state'
import { store } from '../storage/local-store'
import { $, all } from '../ui/dom'
import { icon } from '../ui/icons'
import { syncControls } from './controls'
import { MAIN_STYLES, PRESETS } from './presets'
import { readSettings, withDefaults } from './settings'

export function styleSettings(id: string) {
  if (id === 'auto') {
    const preset = PRESETS.find((p) => p.id === state.autoStyleId)!.settings!
    return { ...preset, ...(state.autoNeedsFilters ? { paintZones: 0 } : {}) }
  }
  return PRESETS.find((p) => p.id === id)?.settings || state.myStyles.find((m) => m.id === id)?.s
}

// a style's settings, keeping what belongs to the person and not to the style
export function withKeptChoices(style) {
  const result = withDefaults(style)
  result.colorMatching = state.settings.colorMatching
  result.ditherColor = state.settings.ditherColor
  return result
}

// was anything changed by hand since the style was picked?
export function isModified() {
  const style = state.sourceImage && state.styleId && styleSettings(state.styleId)
  if (!style) return false
  const original = withKeptChoices(style)
  return Object.keys(original).some((key) => original[key] !== state.settings[key])
}

export function useStyle(id: string) {
  state.styleId = id
  state.settings = withKeptChoices(styleSettings(id))
  syncControls()
  markStyle()
  updateThumbnails()
  schedule()
}

// highlights the style in use and offers to undo the changes made to it
export function markStyle() {
  const modified = isModified()
  all('.card').forEach((card) => {
    const on = card.dataset.id === state.styleId
    card.classList.toggle('on', on)
    card.classList.toggle('modified', on && modified)
  })
  const current = document.querySelector('.card.on em')
  $('resetStyle').hidden = !modified || !current
  $('resetStyle').textContent = `Reset to ${current?.textContent}`
  if (current?.closest('#more')) $('more').hidden = false
}

export function renderStyleCards() {
  const card = (id: string, deletable?: boolean) =>
    `<div class="card" data-id="${id}"><canvas width="150" height="112"></canvas><span><em></em><mark>modified</mark></span><small></small>${deletable ? `<button type="button" class="del" title="Delete">${icon('trash')}</button>` : ''}</div>`
  const main = MAIN_STYLES.map((id) => PRESETS.find((p) => p.id === id))
  const others = PRESETS.filter((p) => !MAIN_STYLES.includes(p.id))
  $('presets').innerHTML =
    `${main.map((p) => card(p.id)).join('')}<button type="button" id="moreBtn">More styles<small>Flag, poster, sticker…</small></button>`
  $('others').innerHTML = others.map((p) => card(p.id)).join('')
  $('mine').innerHTML = state.myStyles.map((m) => card(m.id, true)).join('')
  // names are set as text, never as HTML: they can come from imported files
  const fill = (selector: string, styles: { name: string; hint?: string }[]) =>
    all(selector).forEach((c, i) => {
      c.querySelector('em').textContent = styles[i].name
      c.querySelector('small').textContent = styles[i].hint || ''
    })
  fill('#presets .card', main)
  fill('#others .card', others)
  fill('#mine .card', state.myStyles)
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
