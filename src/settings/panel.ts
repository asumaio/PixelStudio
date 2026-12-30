/** The method, preset and fine-tune controls. */

import { saveBlob } from '../export/download'
import { state } from '../state'
import type { Method } from '../types'
import { $, all } from '../ui/dom'
import { customized } from './controls'
import { SLIDER_GROUPS, SLIDERS } from './presets'
import { readSettings } from './settings'
import { addStyles, deleteStyle, markStyle, useMethod, useStyle } from './style-cards'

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
      `<details class="fold"><summary>${title} <mark></mark></summary>${SLIDERS.filter(
        (s) => s[4] === group,
      )
        .map(slider)
        .join('')}${extras[group]}</details>`,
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
  $('methods').onclick = (e) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.card')
    if (card) useMethod(card.dataset.method as Method)
  }
  $('autoStyle').onclick = () => useStyle('auto')
  $<HTMLSelectElement>('preset').onchange = (e) => useStyle((e.target as HTMLSelectElement).value)
  $('resetStyle').onclick = () => useStyle(state.styleId)
  $('delStyle').onclick = () => deleteStyle(state.styleId)
  // styles saved in this browser by an older version
  state.myStyles = state.myStyles.map((m) => ({ ...m, s: readSettings(m.s) }))
  // the saved preset becomes the one in use
  $('saveStyle').onclick = $('savePreset').onclick = () => {
    const name = prompt('Preset name:', `My preset ${state.myStyles.length + 1}`)
    if (!name) return
    state.styleId = addStyles([{ name, s: state.settings }])
    markStyle()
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
