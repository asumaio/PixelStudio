/** Drop-down menus: a `details.menu` closes on a choice, on a click outside and on Escape. */
import { all } from './dom'

export function initMenus() {
  const closeOthers = (keep?: Element | null) => {
    for (const menu of all<HTMLDetailsElement>('details.menu')) {
      if (menu !== keep) menu.open = false
    }
  }
  document.addEventListener('click', (event) => {
    const target = event.target as Element
    // a choice closes its menu, the summary toggles its own
    closeOthers(target.closest('.menu-list') ? null : target.closest('details.menu'))
  })
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeOthers()
  })
}
