/**
 * The interface is written in English. In Portuguese, every text and tooltip on the page is swapped
 * for its translation as it appears, and swapped back when English is chosen again.
 */
import { PT, PT_PATTERNS } from './pt'

const ATTRIBUTES = ['title', 'aria-label', 'placeholder', 'label']
// text people typed themselves stays as they wrote it
const OWN_TEXT = '#myStyles .card span, #game option, textarea, script, style'

let portuguese = false

// what each text or attribute said in English, and what was put in its place
type Swap = { english: string; shown: string }
const texts = new WeakMap<Text, Swap>()
const attributes = new WeakMap<Element, Map<string, Swap>>()

function lookup(phrase: string): string | undefined {
  if (Object.hasOwn(PT, phrase)) return PT[phrase]
  for (const [pattern, template] of PT_PATTERNS) {
    const found = pattern.exec(phrase)
    if (!found) continue
    return template.replace(/\$(\d)/g, (_, n) => {
      const part = found[+n] ?? ''
      return lookup(part) ?? part
    })
  }
}

/** A phrase in the chosen language, for text that never reaches the page (dialogs). */
export const translate = (english: string) => {
  if (!portuguese) return english
  const phrase = english.replace(/\s+/g, ' ').trim()
  const found = lookup(phrase)
  if (found === undefined) return english
  return english.replace(/^(\s*)[\s\S]*?(\s*)$/, (_, before, after) => before + found + after)
}

function swap(current: string, before: Swap | undefined): Swap {
  // anything that is not what was put there is new English
  const english = before && current === before.shown ? before.english : current
  return { english, shown: translate(english) }
}

function visitText(node: Text) {
  if (node.parentElement?.closest(OWN_TEXT)) return
  const next = swap(node.data, texts.get(node))
  texts.set(node, next)
  if (next.shown !== node.data) node.data = next.shown
}

function visitAttribute(element: Element, name: string) {
  const current = element.getAttribute(name)
  if (current === null) return
  let swaps = attributes.get(element)
  if (!swaps) attributes.set(element, (swaps = new Map()))
  const next = swap(current, swaps.get(name))
  swaps.set(name, next)
  if (next.shown !== current) element.setAttribute(name, next.shown)
}

function visit(root: Node) {
  if (root instanceof Text) return visitText(root)
  if (!(root instanceof Element)) return
  for (const element of [root, ...root.querySelectorAll('*')]) {
    for (const name of ATTRIBUTES) visitAttribute(element, name)
    for (const child of element.childNodes) if (child instanceof Text) visitText(child)
  }
}

const observer = new MutationObserver((changes) => {
  for (const change of changes) {
    if (change.type === 'characterData') visitText(change.target as Text)
    else if (change.type === 'attributes') {
      visitAttribute(change.target as Element, change.attributeName!)
    } else for (const node of change.addedNodes) visit(node)
  }
})

let watching = false

/** `choice` is 'en', 'pt' or 'system', which follows the language of the browser. */
export function setLanguage(choice: string) {
  portuguese = choice === 'pt' || (choice === 'system' && navigator.language.startsWith('pt'))
  document.documentElement.lang = portuguese ? 'pt-PT' : 'en'
  // nothing to do until Portuguese has been asked for once
  if (!portuguese && !watching) return
  visit(document.body)
  if (!watching) {
    watching = true
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRIBUTES,
    })
  }
}
