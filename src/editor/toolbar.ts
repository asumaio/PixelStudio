/** Current tool, current colour and the options bar. */

import { state } from '../state'
import { openText } from '../text/text'
import { $, all, showSliderValue } from '../ui/dom'
import { icon } from '../ui/icons'
import { revealPanel } from '../ui/panels'
import { view } from './canvas'
import { uncrop } from './crop'
import { bindSelectionOptions, selectionOptions } from './selection'
import { draw, fit } from './view'

// fill replaces the colour everywhere
export function setColor(k: number) {
  state.currentColor = k
  $('sw').style.setProperty('--colour', `#${state.paletteHex[k]}`)
  all('#pal button').forEach((b) => b.classList.toggle('cur', +b.dataset.i === k))
  if (state.rendered && state.tool === 'text') draw()
}

// the options bar of the current tool
export function renderToolOptions() {
  const bar = $('opts')
  const heightBefore = bar.offsetHeight
  const button = (id: string, on: boolean, text: string) =>
    `<button type="button" id="${id}" class="${on ? 'on' : ''}">${text}</button>`
  const slider = (id: string, name: string, min: number, max: number, value: number | string) =>
    `<label>${name}<input type="range" id="${id}" min="${min}" max="${max}" value="${value}"><b>${value}</b></label>`
  let html = ''
  if (['pen', 'erase', 'line', 'rect', 'oval'].includes(state.tool)) {
    html += slider('bsize', 'Thickness', 1, 30, state.brushSize)
  }
  if (['pen', 'erase'].includes(state.tool)) {
    html += button('mir', state.mirrorMode, `${icon('mirror')}Mirror`)
  }
  if (['rect', 'oval'].includes(state.tool)) html += button('filled', state.filledShapes, 'Filled')
  if (['fill', 'wand'].includes(state.tool)) {
    const label =
      state.tool === 'wand' ? 'Whole image (same colour)' : 'Whole image (replace colour)'
    html += button('glob', state.wholeImage, label)
  }
  if (state.tool === 'dither') {
    html += slider('osize', 'Brush', 2, 80, $('dsize').value)
    html += button('oAdd', state.brushAddsDots, 'Add dots')
    html += button('oDel', !state.brushAddsDots, 'Remove dots')
  }
  if (state.tool === 'crop') {
    html += '<span>Drag over the area to keep.</span>'
    if (state.sourceImage !== state.originalImage) {
      html += '<button type="button" id="uncrop">Restore original</button>'
    }
  }
  if (state.selection || ['select', 'lasso', 'wand'].includes(state.tool))
    html += selectionOptions()
  bar.innerHTML = html
  bar.hidden = !html || !state.rendered
  bindToolOptions()
  // a taller bar must not cover the artwork
  if (state.fitted && bar.offsetHeight !== heightBefore) fit()
}

function bindToolOptions() {
  const showValue = (input: HTMLInputElement) =>
    (input.nextElementSibling.textContent = input.value)
  const onClick = (id: string, action) => {
    if ($(id)) $(id).onclick = action
  }
  const toggle = (id: string, flip: () => unknown) =>
    onClick(id, () => {
      flip()
      renderToolOptions()
    })
  if (state.selection) bindSelectionOptions()
  if ($('bsize')) {
    $('bsize').oninput = (e) => {
      state.brushSize = +(e.target as HTMLInputElement).value
      showValue($('bsize'))
    }
  }
  if ($('osize')) {
    $('osize').oninput = () => {
      showValue($('osize'))
      $('dsize').value = $('osize').value
      showSliderValue('dsize')
    }
  }
  toggle('mir', () => (state.mirrorMode = !state.mirrorMode))
  toggle('filled', () => (state.filledShapes = !state.filledShapes))
  toggle('glob', () => (state.wholeImage = !state.wholeImage))
  onClick('oAdd', () => useDotsBrush(true))
  onClick('oDel', () => useDotsBrush(false))
  onClick('uncrop', uncrop)
}

export function setTool(name: string) {
  state.tool = name
  state.preview = state.cropBox = null
  all('[data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === name))
  $('dAdd').classList.toggle('on', name === 'dither' && state.brushAddsDots)
  $('dDel').classList.toggle('on', name === 'dither' && !state.brushAddsDots)
  view.style.cursor = name === 'pan' ? 'grab' : name === 'text' ? 'move' : 'crosshair'
  $('txt').hidden = name !== 'text' || !state.rendered
  renderToolOptions()
  if (!state.rendered) return
  if (name === 'text') {
    revealPanel('adjust')
    openText()
  } else draw()
}

export function useDotsBrush(adds) {
  if (!state.rendered) return
  state.brushAddsDots = adds
  setTool('dither')
}
