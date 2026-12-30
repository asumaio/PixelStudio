/** The "Adjust" tab and the style cards. */

import { schedule } from '../convert/convert'
import { updateThumbnails } from '../convert/thumbnails'
import { saveBlob } from '../export/download'
import { state } from '../state'
import { store } from '../storage/local-store'
import { $, all } from '../ui/dom'
import { customized, syncControls } from './controls'
import { SLIDERS } from './presets'
import { readSettings } from './settings'
import { addStyles, renderStyleCards, useStyle } from './style-cards'

export function initSettingsPanel() {
  $('p-tune').innerHTML =
    SLIDERS.map(
      ([key, text, min, max]) =>
        `<label>${text} <b></b><input type="range" data-setting="${key}" min="${min}" max="${max}"></label>`,
    ).join('') +
    `<label>Border colour<select id="bcolor" style="width:100%"><option value="white">White</option><option value="black">Black</option></select></label>
 <label class="chk"><input type="checkbox" data-setting="removeBackground"> Remove the background automatically</label>
 <label class="chk"><input type="checkbox" data-setting="blackWhite"> Black and white only</label>
 <label class="chk"><input type="checkbox" data-setting="flatBackground"> Single-colour background</label>
 <label class="chk"><input type="checkbox" data-setting="paintZones"> Paint by zones (solid colours, like by hand)</label>
 <label class="chk"><input type="checkbox" id="flatk"> Flat colour mode (flags)</label>`
  all<HTMLInputElement>('[data-setting]').forEach((input) => {
    input.oninput = () => {
      const key = input.dataset.setting
      state.settings[key] = input.type === 'checkbox' ? +input.checked : +input.value
      if (key === 'cleanStroke') state.settings.autoStroke = 0 // automatic only until the person chooses
      if (input.previousElementSibling) input.previousElementSibling.textContent = input.value
      if (key === 'paintZones') syncControls()
      customized()
    }
  })
  $('bcolor').onchange = (e) => {
    state.settings.borderColor = (e.target as HTMLInputElement).value
    schedule()
  }
  $('flatk').onchange = (e) => {
    state.settings.mode = (e.target as HTMLInputElement).checked ? 'flat' : 'filter'
    customized()
  }
  $('presets').onclick = $('mine').onclick = (e) => {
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
