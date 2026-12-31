/** Project files and autosave. */

import { applyDithering } from '../dither/apply'
import { closeArea, imageSettings } from '../editor/area'
import { paint } from '../editor/view'
import { readImage, setImage } from '../io/open'
import { GAMES, paletteOfProject } from '../palette/games'
import { setGame } from '../palette/palette'
import { renderPalette } from '../palette/panel'
import { readSettings } from '../settings/settings'
import { markStyle } from '../settings/style-cards'
import { state } from '../state'
import { $ } from '../ui/dom'
import { translate } from '../ui/language'

export function projectData() {
  const canvas = document.createElement('canvas')
  canvas.width = state.sourceImage.width
  canvas.height = state.sourceImage.height
  // willReadFrequently gives the same pixels the conversion reads, even for JPEG
  canvas.getContext('2d', { willReadFrequently: true }).drawImage(state.sourceImage, 0, 0)
  return JSON.stringify({
    app: 'pixelstudio',
    game: state.gameId,
    palette: { name: GAMES[state.gameId].name, hex: state.paletteHex },
    owned: [...state.ownedColors],
    width: state.artWidth,
    settings: imageSettings(),
    edits: [...state.edits],
    mask: state.ditherMask ? [...state.ditherMask.entries()].filter(([, v]) => v) : [],
    image: canvas.toDataURL(),
    referenceWidth: state.sourceImage.referenceWidth,
  })
}

// the autosaved project lives in IndexedDB
export const database = (mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest) =>
  new Promise((resolve, reject) => {
    const opening = indexedDB.open('pixelstudio', 1)
    opening.onupgradeneeded = () => opening.result.createObjectStore('s')
    opening.onerror = reject
    opening.onsuccess = () => {
      const request = action(opening.result.transaction('s', mode).objectStore('s'))
      request.onsuccess = () => resolve(request.result)
      request.onerror = reject
    }
  })

export function autosave() {
  clearTimeout(state.autosaveTimer)
  state.autosaveTimer = window.setTimeout(async () => {
    if (!state.rendered || state.currentStroke) return
    try {
      const data = projectData()
      await database('readwrite', (s) => s.put(data, 'last'))
    } catch {}
  }, 2500)
}

export async function openProject(file: File) {
  try {
    const project = JSON.parse(await file.text())
    // 'pixelforge' is the old name of the app
    const known = ['pixelstudio', 'pixelforge'].includes(project.app)
    if (!known || !String(project.image).startsWith('data:image/')) throw 0
    const image = await readImage(project.image)
    if (project.referenceWidth > 0) image.referenceWidth = +project.referenceWidth
    state.originalImage = image
    state.sourceImage = null
    setGame(paletteOfProject(project.game, project.palette))
    state.ownedColors = new Set(
      project.owned.filter((k: number) => k >= 0 && k < state.paletteHex.length),
    )
    renderPalette()
    closeArea()
    state.settings = readSettings(project.settings)
    state.styleId = ''
    $('w').value = String(+project.width)
    state.onConverted = () => {
      for (const [i, v] of project.mask || []) {
        if (i >= 0 && i < state.ditherMask.length && (v === 1 || v === 2)) state.ditherMask[i] = v
      }
      state.rendered = applyDithering(
        state.converted,
        state.conversion,
        state.artWidth,
        state.settings,
        state.ditherMask,
      )
      const valid = ([i, k]: number[]) =>
        i >= 0 && i < state.artWidth * state.artHeight && k >= -1 && k < state.paletteHex.length
      state.edits = new Map(project.edits.filter(valid))
      paint()
    }
    setImage(image)
    markStyle()
  } catch {
    alert(translate('Not a valid Pixel Studio project.'))
  }
}
