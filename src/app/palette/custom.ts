/** The list of palettes and the dialog that adds and changes the person's own. */

import { state } from '../state'
import { store } from '../storage/local-store'
import { $ } from '../ui/dom'
import { deletePalette, GAMES, savePalette } from './games'
import { setGame } from './palette'

const LARGEST = 256

/** The hex codes in a text, without repeats. */
export function readHexCodes(text: string) {
  const codes = text.match(/(?<![0-9a-f])[0-9a-f]{6}(?![0-9a-f])/gi) || []
  return [...new Set(codes.map((code) => code.toLowerCase()))].slice(0, LARGEST)
}

// the palette being changed, or null for a new one
let editing: string | null = null

function preview() {
  const hex = readHexCodes($('custom').value)
  $('palPreview').innerHTML = hex.map((h) => `<i style="background:#${h}"></i>`).join('')
  $('palCount').textContent =
    hex.length < 2 ? 'Paste at least 2 colours, such as #000000 #ffffff.' : `${hex.length} colours`
  $('useCustom').disabled = hex.length < 2
}

function openDialog(id: string | null) {
  editing = id
  $('paletteTitle').textContent = id ? 'Edit palette' : 'New palette'
  $('palName').value = id ? GAMES[id].name : 'My palette'
  $('custom').value = id ? GAMES[id].hex.map((h) => `#${h}`).join(' ') : ''
  $('palDelete').hidden = !id
  preview()
  $<HTMLDialogElement>('paletteDialog').showModal()
}

function save() {
  const hex = readHexCodes($('custom').value)
  const name = $('palName').value.trim() || 'My palette'
  const sameColours = editing && GAMES[editing].hex.join() === hex.join()
  const id = savePalette(name, hex, editing ?? undefined)
  $<HTMLDialogElement>('paletteDialog').close()
  // a new name alone does not touch the artwork
  if (sameColours) return renderPaletteList()
  store.set(`own_${id}`, null)
  setGame(id)
}

/** Fills the list; names are typed by people, so never as HTML. */
export function renderPaletteList() {
  $('game').replaceChildren(...Object.entries(GAMES).map(([id, { name }]) => new Option(name, id)))
  $('game').value = state.gameId
  $('palEdit').hidden = state.gameId === 'wplace'
  $('free').hidden = !GAMES[state.gameId].free
}

export function initPalettes() {
  $('game').onchange = () => setGame($('game').value)
  $('palNew').onclick = () => openDialog(null)
  $('palEdit').onclick = () => openDialog(state.gameId)
  $('custom').oninput = preview
  $('useCustom').onclick = save
  $('palDelete').onclick = () => {
    $<HTMLDialogElement>('paletteDialog').close()
    deletePalette(editing)
    setGame('wplace')
  }
}
