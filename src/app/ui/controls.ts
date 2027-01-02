/** Wires buttons, drag and drop, paste and the keyboard. */

import { refresh, schedule } from '../convert/convert'
import { updateThumbnails } from '../convert/thumbnails'
import { redither } from '../dither/apply'
import { ARTIST_PATTERNS, DIFFUSION_KERNELS } from '../dither/patterns'
import { imageSettings } from '../editor/area'
import { view } from '../editor/canvas'
import { history } from '../editor/crop'
import { beginStroke, commitStroke, setDots, setPixel } from '../editor/history'
import { setSelection } from '../editor/selection'
import { showStats } from '../editor/stats'
import { renderToolOptions, setColor, setTool, useDotsBrush } from '../editor/toolbar'
import { draw, fit, paint, resized, zoomAt } from '../editor/view'
import { convertMany } from '../export/batch'
import { findLonePixels, showCheckup } from '../export/check'
import { openProject } from '../export/project'
import { loadFile } from '../io/open'
import { GAMES } from '../palette/games'
import { setGame } from '../palette/palette'
import { setOwnedColors, toggleOwned } from '../palette/panel'
import { customized, syncControls } from '../settings/controls'
import { applyFinish } from '../settings/finish'
import { renderStyleCards } from '../settings/style-cards'
import { state } from '../state'
import { applyText, textChanged } from '../text/text'
import { $, all, showSliderValue } from './dom'
import { TOOLS } from './icons'
import { isMaximised, maximise } from './panels'

// forgets the hand painted dot areas, as one undo step
function clearDotAreas() {
  if (!state.ditherMask) return
  beginStroke()
  state.ditherMask.forEach((_, i) => {
    if (!state.selection || state.selection[i]) setDots(i, 0)
  })
  commitStroke()
}

export function initControls() {
  $('pal').onclick = (e) => {
    const b = (e.target as HTMLInputElement).closest('button')
    if (b) setColor(+b.dataset.i)
  }
  $('pal').ondblclick = (e) => {
    const b = (e.target as HTMLInputElement).closest('button')
    if (b) toggleOwned(b)
  }
  $('pal').oncontextmenu = (e) => {
    e.preventDefault()
    const b = (e.target as HTMLInputElement).closest('button')
    if (b) toggleOwned(b)
  }
  $('free').onclick = () =>
    setOwnedColors(new Set(state.paletteHex.map((_, i) => i).slice(0, GAMES[state.gameId].free)))
  $('all').onclick = () => setOwnedColors(new Set(state.paletteHex.map((_, i) => i)))
  $('used').onclick = (e) => {
    const d = (e.target as HTMLInputElement).closest<HTMLElement>('.used')
    if (!d) return
    const k = +d.dataset.k
    state.highlightedColor = state.highlightedColor === k ? -1 : k
    setColor(k)
    paint()
  }
  // cooldown and team size only change the time estimate
  for (const id of ['cool', 'team']) {
    showSliderValue(id)
    $(id).oninput = () => {
      showSliderValue(id)
      showStats()
    }
  }
  $('w').onchange = schedule
  $('areaDone').onclick = () => setSelection(null)
  $('sizes').onclick = (e) => {
    const b = (e.target as HTMLInputElement).closest('button')
    if (!b || !state.sourceImage) return
    $('w').value = String(
      b.dataset.px || Math.round(Math.min(state.sourceImage.width, 4000) / +b.dataset.f),
    )
    schedule()
  }
  all('[data-t]').forEach((b) => (b.onclick = () => setTool(b.dataset.t)))
  $('sw').onclick = () => setTool('pen')
  $('help').onclick = () => $<HTMLDialogElement>('keys').showModal()
  $('dAdd').onclick = () => useDotsBrush(true)
  $('dDel').onclick = () => useDotsBrush(false)
  $('dClear').onclick = () => {
    clearDotAreas()
    redither()
  }
  showSliderValue('dsize')
  $('dsize').oninput = () => showSliderValue('dsize')
  $('pattern').oninput = () => {
    state.settings.pattern = $('pattern').value
    applyFinish()
  }
  $('dstr').oninput = () => {
    state.settings.ditherStrength = +$('dstr').value
    applyFinish(true)
  }
  $('dplace').oninput = () => {
    state.settings.ditherPlacement = $('dplace').value
    applyFinish()
  }
  $('dserpentine').onchange = () => {
    state.settings.serpentine = +$<HTMLInputElement>('dserpentine').checked
    applyFinish()
  }
  $('dcolor').oninput = () => {
    state.settings.ditherColor = $('dcolor').value
    applyFinish()
  }
  // the three kinds of shading
  $('fSolid').onclick = () => {
    state.settings.dither = 0
    clearDotAreas()
    applyFinish()
  }
  $('fArt').onclick = () => {
    state.settings.dither = 1
    const { pattern } = state.settings
    // the simple conversion has no shading for the artist patterns to follow
    if (state.settings.mode === 'faithful') {
      if (ARTIST_PATTERNS[pattern] || DIFFUSION_KERNELS[pattern]) state.settings.pattern = 'bayer4'
      state.settings.ditherPlacement = 'smooth'
    } else {
      if (!ARTIST_PATTERNS[pattern]) state.settings.pattern = 'artist'
      state.settings.ditherPlacement = 'all'
    }
    applyFinish()
  }
  $('fDots').onclick = () => {
    state.settings.dither = 1
    if (ARTIST_PATTERNS[state.settings.pattern]) state.settings.pattern = 'bayer4'
    state.settings.ditherPlacement = 'all'
    applyFinish()
  }
  $('algo').onchange = (e) => {
    // the algorithm belongs to the person: the same for the image and a selected area
    const algorithm = (e.target as HTMLInputElement).value
    state.settings.colorMatching = imageSettings().colorMatching = algorithm
    refresh()
  }
  $('reduceMatching').onchange = (e) => {
    state.settings.reduceMatching = (e.target as HTMLInputElement).value
    customized()
    updateThumbnails()
  }
  $('undo').onclick = () => history(true)
  $('redo').onclick = () => history(false)
  $('fit').onclick = fit
  $('zin').onclick = () => zoomAt(1.4)
  $('zout').onclick = () => zoomAt(1 / 1.4)
  $('cmp').onclick = () => {
    state.showSplit = !state.showSplit
    $('cmp').classList.toggle('on', state.showSplit)
    draw()
  }
  $('gridb').onclick = () => {
    state.showGrid = !state.showGrid
    $('gridb').classList.toggle('on', state.showGrid)
    draw()
  }
  for (const id of ['tText', 'tMode', 'tH', 'tT', 'tS', 'tR']) $(id).oninput = textChanged
  $('tApply').onclick = applyText
  $('open').onclick = $('drop').onclick = () => $('file').click()
  $('file').onchange = (e) => {
    loadFile((e.target as HTMLInputElement).files[0])
    ;(e.target as HTMLInputElement).value = ''
  }
  $('batch').onclick = () => $('bfiles').click()
  $('bfiles').onchange = async (e) => {
    const input = e.target as HTMLInputElement
    const files = [...input.files]
    input.value = ''
    await convertMany(files)
  }
  $('openP').onclick = () => $('pfile').click()
  $('pfile').onchange = (e) => {
    if ((e.target as HTMLInputElement).files[0])
      openProject((e.target as HTMLInputElement).files[0])
    ;(e.target as HTMLInputElement).value = ''
  }
  $('polish').onclick = () => {
    beginStroke()
    for (const [i, color] of findLonePixels()) setPixel(i, color)
    commitStroke()
    paint()
    showCheckup()
  }
  $('export').onclick = () => {
    showCheckup()
    $('wplaceExport').hidden = state.gameId !== 'wplace'
    $<HTMLDialogElement>('exports').showModal()
  }
  window.addEventListener('dragover', (e: DragEvent) => e.preventDefault())
  window.addEventListener('drop', (e: DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (!file) return
    if (/\.json$/i.test(file.name)) openProject(file)
    else loadFile(file)
  })
  window.addEventListener('paste', (e: ClipboardEvent) => {
    if ((e.target as HTMLInputElement).matches('input,textarea')) return
    const file = [...e.clipboardData.files][0]
    const text = e.clipboardData.getData('text')
    if (file) loadFile(file)
    else if (/<svg[\s>]/i.test(text)) {
      loadFile(new File([text], 'pasted.svg', { type: 'image/svg+xml' }))
    }
  })
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (
      (e.target as HTMLInputElement).matches(
        'input[type=text],input[type=number],textarea,select',
      ) ||
      !state.rendered ||
      document.querySelector('dialog[open]')
    )
      return
    const k = e.key.toLowerCase()
    if (e.ctrlKey || e.metaKey) {
      if (k === 'z') {
        e.preventDefault()
        history(!e.shiftKey)
      }
      if (k === 'd') {
        e.preventDefault()
        setSelection(null)
      }
      if (k === 'a') {
        e.preventDefault()
        setSelection(new Uint8Array(state.artWidth * state.artHeight).fill(1))
      }
      if (k === 'y') {
        e.preventDefault()
        history(false)
      }
      return
    }
    if (k === ' ') {
      e.preventDefault()
      state.spaceHeld = true
      view.style.cursor = 'grab'
      return
    }
    const t = Object.keys(TOOLS).find((n) => TOOLS[n][1].toLowerCase() === k)
    if (k === '[' || k === ']') {
      const d = k === ']' ? 1 : -1
      state.brushSize = Math.max(1, Math.min(30, state.brushSize + d))
      $('dsize').value = String(+$('dsize').value + d * 4)
      showSliderValue('dsize')
      renderToolOptions()
      return
    }
    if (k === 'escape') {
      if (isMaximised()) return maximise(false)
      setSelection(null)
      setTool('pan')
      return
    }
    if (e.key === '?') {
      $<HTMLDialogElement>('keys').showModal()
      return
    }
    if (t) setTool(t)
    if (k === '0') fit()
    if (k === 'f') maximise()
    if (k === 'o') {
      state.showOriginal = true
      draw()
    }
  })
  window.addEventListener('keyup', (e: KeyboardEvent) => {
    if (e.key === ' ') {
      state.spaceHeld = false
      view.style.cursor = state.tool === 'pan' ? 'grab' : 'crosshair'
    }
    if (e.key.toLowerCase() === 'o') {
      state.showOriginal = false
      draw()
    }
  })
  new ResizeObserver(resized).observe($('stage'))
  renderStyleCards()
  syncControls()
  setGame(state.gameId)
}
