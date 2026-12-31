/** The person's preferences: how the studio looks and starts. Kept in this browser. */
import { fit } from '../editor/view'
import { state } from '../state'
import { store } from '../storage/local-store'
import { $, all } from './dom'
import { setLanguage } from './language'

const DEFAULTS = {
  /** 'system' follows the browser's language */
  language: 'system',
  theme: 'system',
  accent: 'blue',
  density: 'compact',
  canvas: 'theme',
  wheelZoom: true,
  /** width of a newly opened image: a number of pixels or "original" */
  startWidth: '256',
  toolNames: false,
  toolSide: 'left',
}

const saved = store.get('prefs') || {}
export const prefs = { ...DEFAULTS, ...saved }

const systemDark = matchMedia('(prefers-color-scheme: dark)')

function applyPrefs() {
  setLanguage(prefs.language)
  const root = document.documentElement
  const dark = prefs.theme === 'dark' || (prefs.theme === 'system' && systemDark.matches)
  root.dataset.theme = dark ? 'dark' : 'light'
  root.dataset.accent = prefs.accent
  root.dataset.density = prefs.density
  root.dataset.canvas = prefs.canvas
  document.body.classList.toggle('tool-names', prefs.toolNames)
  document.body.classList.toggle('tools-right', prefs.toolSide === 'right')
  document
    .querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    .setAttribute('content', dark ? '#222222' : '#fafafa')
  for (const control of all('[data-pref]')) {
    const value = prefs[control.dataset.pref]
    if (control instanceof HTMLInputElement) control.checked = value
    for (const button of control.querySelectorAll('button')) {
      const on = button.dataset.value === value
      button.classList.toggle('on', on)
      button.setAttribute('aria-pressed', String(on))
    }
  }
  if (state.fitted) fit()
}

function changePrefs(changes: Partial<typeof DEFAULTS>) {
  Object.assign(prefs, changes)
  store.set('prefs', prefs)
  applyPrefs()
}

/** The width a new image starts with; `own` is its real width. */
export const startWidth = (own: number) =>
  prefs.startWidth === 'original' ? own : Math.min(own, +prefs.startWidth)

export function initPrefs() {
  for (const control of all('[data-pref]')) {
    const key = control.dataset.pref
    if (control instanceof HTMLInputElement) {
      control.onchange = () => changePrefs({ [key]: control.checked })
    } else {
      control.onclick = (e) => {
        const { value } = (e.target as HTMLElement).dataset
        if (value) changePrefs({ [key]: value })
      }
    }
  }
  $('settings').onclick = () => $<HTMLDialogElement>('prefs').showModal()
  $('resetPrefs').onclick = () => changePrefs(DEFAULTS)
  systemDark.addEventListener('change', applyPrefs)
  applyPrefs()
}
