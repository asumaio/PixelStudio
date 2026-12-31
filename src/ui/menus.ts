/** Drop-down menus: a `details.menu` closes on a choice, on a click outside and on Escape. */
import { all } from './dom'

// fixed on the screen, so that a panel that scrolls does not cut the list
function position(menu: HTMLDetailsElement) {
  const list = menu.querySelector<HTMLElement>('.menu-list')
  const button = menu.querySelector('summary').getBoundingClientRect()
  const { offsetWidth, offsetHeight } = list
  const left = Math.min(button.left, innerWidth - offsetWidth - 8)
  const below = button.bottom + 4
  const top = below + offsetHeight > innerHeight - 8 ? button.top - offsetHeight - 4 : below
  list.style.left = `${Math.max(8, left)}px`
  list.style.top = `${Math.max(8, top)}px`
}

export function initMenus() {
  const menus = () => all<HTMLDetailsElement>('details.menu')
  const closeOthers = (keep?: Element | null) => {
    for (const menu of menus()) if (menu !== keep) menu.open = false
  }
  for (const menu of menus()) {
    menu.addEventListener('toggle', () => {
      if (menu.open) position(menu)
    })
  }
  document.addEventListener('click', (event) => {
    const target = event.target as Element
    // a choice closes its menu, the summary toggles its own
    closeOthers(target.closest('.menu-list') ? null : target.closest('details.menu'))
  })
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeOthers()
  })
  addEventListener('resize', () => closeOthers())
}
