/** The fine-tune controls and the style cards. */

import { updateThumbnails } from '../convert/thumbnails'
import { saveBlob } from '../export/download'
import { state } from '../state'
import { store } from '../storage/local-store'
import { $, all } from '../ui/dom'
import { customized } from './controls'
import { SLIDER_GROUPS, SLIDERS } from './presets'
import { readSettings } from './settings'
import { addStyles, renderStyleCards, useStyle } from './style-cards'

const slider = ([key, text, min, max, , hint]: (typeof SLIDERS)[number]) =>
  `<label>${text} <b></b><input type="range" data-setting="${key}" min="${min}" max="${max}"><small>${hint}</small></label>`

const checkbox = (key: string, text: string) =>
  `<label class="chk"><input type="checkbox" data-setting="${key}"> ${text}</label>`

export function initSettingsPanel() {
  const extras = [
    checkbox('blackWhite', 'Only black and white'),
    '',
    `<label>Border colour<select id="bcolor" style="width:100%"><option value="white">White</option><option value="black">Black</option></select></label>` +
      checkbox('removeBackground', 'Remove the background automatically') +
      checkbox('flatBackground', 'Single-colour background'),
  ]
  $('fine').innerHTML = SLIDER_GROUPS.map(
    (title, group) =>
      `<section><h2>${title}</h2>${SLIDERS.filter((s) => s[4] === group)
        .map(slider)
        .join('')}${extras[group]}</section>`,
  ).join('')
  all<HTMLInputElement>('[data-setting]').forEach((input) => {
    input.oninput = () => {
      const key = input.dataset.setting
      state.settings[key] = input.type === 'checkbox' ? +input.checked : +input.value
      if (key === 'cleanStroke') state.settings.autoStroke = 0 // automatic only until the person chooses
      if (input.previousElementSibling) input.previousElementSibling.textContent = input.value
      customized()
    }
  })
  $('bcolor').onchange = (e) => {
    state.settings.borderColor = (e.target as HTMLInputElement).value
    customized()
  }
  $('presets').onclick =
    $('others').onclick =
    $('mine').onclick =
      (e) => {
        if ((e.target as HTMLInputElement).closest('#moreBtn')) {
          $('more').hidden = !$('more').hidden
          updateThumbnails()
          return
        }
        const card = (e.target as HTMLInputElement).closest<HTMLElement>('.card')
        if (!card) return
        if ((e.target as HTMLInputElement).closest('.del')) {
          state.myStyles = state.myStyles.filter((m) => m.id !== card.dataset.id)
          store.set('styles', state.myStyles)
          renderStyleCards()
          updateThumbnails()
          return
        }
        useStyle(card.dataset.id)
      }
  $('resetStyle').onclick = () => useStyle(state.styleId)
  // styles saved in this browser by an older version
  state.myStyles = state.myStyles.map((m) => ({ ...m, s: readSettings(m.s) }))
  $('saveStyle').onclick = () => {
    const name = prompt('Style name:', `My style ${state.myStyles.length + 1}`)
    if (name) addStyles([{ name, s: state.settings }])
  }
  $('expStyle').onclick = () =>
    saveBlob(
      new Blob([JSON.stringify(state.myStyles, null, 1)], { type: 'application/json' }),
      'pixelstudio-styles.json',
    )
  $('impStyle').onclick = () => $('sfile').click()
  $('sfile').onchange = async (e) => {
    try {
      addStyles(JSON.parse(await (e.target as HTMLInputElement).files[0].text()))
    } catch {
      alert('Invalid styles file.')
    }
    ;(e.target as HTMLInputElement).value = ''
  }
}
