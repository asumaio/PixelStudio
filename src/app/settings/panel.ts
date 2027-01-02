/** The method, preset and fine-tune controls. */

import { saveBlob } from '../export/download'
import { state } from '../state'
import { $, all } from '../ui/dom'
import { translate } from '../ui/language'
import { customized, syncControls } from './controls'
import { CURVE, initCurve } from './curve'
import { applyFinish } from './finish'
import { SLIDER_GROUPS, SLIDERS } from './presets'
import { readSettings } from './settings'
import {
  addStyles,
  DOT_SETTINGS,
  deleteStyle,
  markStyle,
  originalSettings,
  useStyle,
} from './style-cards'

const slider = ([key, text, min, max, , hint]: (typeof SLIDERS)[number]) =>
  `<label data-name="${text}" title="${hint} Double-click to reset.">${text} <b></b><input type="range" data-setting="${key}" min="${min}" max="${max}"></label>`

const checkbox = (key: string, text: string) =>
  `<label class="field" data-name="${text}">${text}<input type="checkbox" data-setting="${key}"></label>`

const ALGORITHM = `<label class="field">Colour matching<select id="algo"><option value="balanced">Balanced</option><option value="light">By light</option><option value="hue">By hue (vivid)</option><option value="plain">Plain OKLab</option></select></label>`

const MATCHING = `<label class="field" data-name="Closest colour by">Closest colour by<select id="reduceMatching" title="How Reduce only decides which of your colours is closest."><option value="accurate">Most accurate</option><option value="oklab">OKLab</option><option value="ciede2000">CIEDE2000</option><option value="cie94">CIE94</option><option value="cielab">CIELAB</option><option value="redmean">Redmean (fast)</option><option value="weighted">Weighted RGB</option><option value="rgb">Plain RGB</option></select></label>`

// back to the values of the style in use
function resetSettings(keys: string[]) {
  const original = originalSettings()
  if (!original) return
  for (const key of keys) state.settings[key] = original[key]
  // fixing the stroke is automatic again, as in the style
  if (keys.includes('cleanStroke')) state.settings.autoStroke = original.autoStroke
  syncControls()
  customized()
}

export function initSettingsPanel() {
  const before = [
    '',
    '',
    checkbox('removeBackground', 'Remove the background') +
      checkbox('flatBackground', 'Single-colour background'),
  ]
  const after = [
    checkbox('blackWhite', 'Only black and white') + ALGORITHM + MATCHING,
    '',
    `<label class="field" data-name="Border colour">Border colour<select id="bcolor"><option value="white">White</option><option value="black">Black</option></select></label>`,
    CURVE,
  ]
  $('fine').innerHTML = SLIDER_GROUPS.map(
    (title, group) =>
      // colour is what gets adjusted most: open from the start
      `<details class="fold group"${group === 0 ? ' open' : ''}><summary>${title}<mark></mark><button type="button" class="reset" hidden>Reset</button></summary>${before[group] ?? ''}${group === 3 ? after[group] : ''}${SLIDERS.filter(
        (s) => s[4] === group,
      )
        .map(slider)
        .join('')}${group === 3 ? '' : after[group]}</details>`,
  ).join('')
  initCurve()
  // the dots come after the colours
  $('fine').firstElementChild.after($('dotsSection'))
  for (const group of all('#fine .group')) {
    group.querySelector<HTMLElement>('.reset').onclick = (e) => {
      e.preventDefault() // the summary around it would fold the group
      const keys = [...group.querySelectorAll<HTMLElement>('[data-setting]')].map(
        (input) => input.dataset.setting,
      )
      resetSettings(group.querySelector('#bcolor') ? [...keys, 'borderColor'] : keys)
    }
  }
  $('resetDots').onclick = (e) => {
    e.preventDefault()
    resetSettings(DOT_SETTINGS)
    applyFinish(true)
  }
  all<HTMLInputElement>('[data-setting]').forEach((input) => {
    input.oninput = () => {
      const key = input.dataset.setting
      state.settings[key] = input.type === 'checkbox' ? +input.checked : +input.value
      if (key === 'cleanStroke') state.settings.autoStroke = 0 // automatic only until the person chooses
      if (input.previousElementSibling) input.previousElementSibling.textContent = input.value
      customized()
    }
  })
  // double-click a slider or its name: back to the value of the style
  all<HTMLInputElement>('#fine input[type="range"]').forEach((input) => {
    input.closest('label').ondblclick = () => {
      const value = originalSettings()?.[input.dataset.setting]
      if (value === undefined) return
      input.value = String(value)
      input.dispatchEvent(new Event('input'))
    }
  })
  $('bcolor').onchange = (e) => {
    state.settings.borderColor = (e.target as HTMLInputElement).value
    customized()
  }
  $('styles').onclick = $('myStyles').onclick = (e) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.card')
    if (card) useStyle(card.dataset.style)
  }
  $('resetStyle').onclick = () => useStyle(state.styleId)
  $('delStyle').onclick = () => deleteStyle(state.styleId)
  // styles saved in this browser by an older version
  state.myStyles = state.myStyles.map((m) => ({ ...m, s: readSettings(m.s) }))
  // the saved preset becomes the one in use
  $('saveStyle').onclick = $('savePreset').onclick = () => {
    const name = prompt(
      translate('Style name:'),
      translate(`My style ${state.myStyles.length + 1}`),
    )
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
      alert(translate('Invalid styles file.'))
    }
    ;(e.target as HTMLInputElement).value = ''
  }
}
