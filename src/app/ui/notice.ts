/** A short message over the page that goes away by itself. */
import { $ } from './dom'

let timer = 0

export function notice(text: string) {
  $('notice').textContent = text
  $('notice').hidden = false
  clearTimeout(timer)
  timer = window.setTimeout(() => ($('notice').hidden = true), 4000)
}
