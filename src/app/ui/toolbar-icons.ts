/** Icons and names of the tool rail and the keyboard help. */
import { $, all } from './dom'
import { icon, TOOLS } from './icons'

export function initToolbarIcons() {
  all('[data-i]').forEach((e) => e.insertAdjacentHTML('afterbegin', icon(e.dataset.i)))
  for (const b of all('#rail [data-t]')) {
    const [n, k] = TOOLS[b.dataset.t]
    b.innerHTML = `${icon(b.dataset.t)}<span>${n}</span>`
    b.title += ` (${k})`
    b.setAttribute('aria-label', n)
  }
  $('keyTable').innerHTML =
    Object.values(TOOLS)
      .map(([n, k]) => `<tr><td><kbd>${k}</kbd></td><td>${n}</td></tr>`)
      .join('') +
    [
      ['Space', 'Move (hold)'],
      ['[ ]', 'Smaller / larger brush'],
      ['O', 'Show original (hold)'],
      ['0', 'Fit to screen'],
      ['F', 'Maximise the canvas'],
      ['Ctrl+Z / Ctrl+Y', 'Undo / redo (crops too)'],
      ['Ctrl+A / Ctrl+D', 'Select all / deselect'],
      ['Shift / Ctrl + select', 'Add to / remove from the selection'],
      ['Esc', 'Deselect, back to moving'],
    ]
      .map(([k, n]) => `<tr><td><kbd>${k}</kbd></td><td>${n}</td></tr>`)
      .join('')
}
