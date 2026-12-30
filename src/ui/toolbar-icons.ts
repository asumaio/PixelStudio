/** Icons and names of the tool rail and the keyboard help. */
import { $, all } from './dom'
import { icon, pix, TOOLS } from './icons'

export function initToolbarIcons() {
  all('[data-i]').forEach((e) => e.insertAdjacentHTML('afterbegin', icon(e.dataset.i)))
  for (const b of all('#rail [data-t]')) {
    const [n, k] = TOOLS[b.dataset.t]
    b.innerHTML = `${pix(b.dataset.t)}<span>${n}</span><kbd>${k}</kbd>`
    b.title += ` (${k})`
  }
  for (const [id, n] of [
    ['undo', 'Undo'],
    ['redo', 'Redo'],
    ['help', 'Keys'],
  ])
    $(id).innerHTML = `${pix(id)}<span>${n}</span>`
  for (const id of ['discord', 'coffee']) $(id).insertAdjacentHTML('afterbegin', pix(id))
  $('keyTable').innerHTML =
    Object.values(TOOLS)
      .map(([n, k]) => `<tr><td><kbd>${k}</kbd></td><td>${n}</td></tr>`)
      .join('') +
    [
      ['Space', 'Move (hold)'],
      ['[ ]', 'Smaller / larger brush'],
      ['O', 'Show original (hold)'],
      ['0', 'Fit to screen'],
      ['Ctrl+Z / Ctrl+Y', 'Undo / redo (crops too)'],
      ['Ctrl+A / Ctrl+D', 'Select all / deselect'],
      ['Shift / Ctrl + select', 'Add to / remove from the selection'],
      ['Esc', 'Deselect, back to moving'],
    ]
      .map(([k, n]) => `<tr><td><kbd>${k}</kbd></td><td>${n}</td></tr>`)
      .join('')
}
