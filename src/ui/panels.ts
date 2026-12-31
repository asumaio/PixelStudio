/**
 * The panels around the canvas. On a wide window each one sits in a dock (left, right or bottom),
 * and can be dragged to another, resized and collapsed. On a phone they share one sheet, a tab each.
 */
import { fit } from '../editor/view'
import { store } from '../storage/local-store'
import { $, all } from './dom'
import { icon } from './icons'

type Dock = 'left' | 'right' | 'bottom'
type PanelId = 'size' | 'style' | 'adjust' | 'palette' | 'used'

const DOCKS: Dock[] = ['left', 'right', 'bottom']
const NAMES: Record<PanelId, string> = {
  size: 'Size',
  style: 'Style',
  adjust: 'Adjust',
  palette: 'Palette',
  used: 'Colours used',
}
const HEADER = 32
// a dock dragged thinner than this closes
const CLOSE_AT = { side: 110, bottom: 40 }
const SMALLEST = { side: 176, bottom: 64 }

interface Layout {
  docks: Record<Dock, PanelId[]>
  /** width of the side docks and height of the bottom one; 0 follows the content */
  size: Record<Dock, number>
  closed: Partial<Record<Dock, boolean>>
  collapsed: Partial<Record<PanelId, boolean>>
  /** height (or width, at the bottom) given by hand to a panel */
  share: Partial<Record<PanelId, number>>
}

const defaultLayout = (): Layout => ({
  docks: { left: ['size', 'style'], right: ['adjust', 'used'], bottom: ['palette'] },
  size: { left: 248, right: 264, bottom: 0 },
  closed: {},
  collapsed: { used: true },
  share: {},
})

// a saved layout is only used when it holds every panel exactly once
function savedLayout() {
  const saved = store.get('layout') as Layout | null
  const placed = DOCKS.flatMap((dock) => saved?.docks?.[dock] ?? []).sort()
  const complete = placed.join() === Object.keys(NAMES).sort().join()
  return complete ? { ...defaultLayout(), ...saved } : defaultLayout()
}

let layout = savedLayout()
const panels = {} as Record<PanelId, HTMLElement>
const phone = matchMedia('(max-width: 820px), (max-height: 500px) and (pointer: coarse)')

const element = (html: string) => {
  const template = document.createElement('template')
  template.innerHTML = html
  return template.content.firstElementChild as HTMLElement
}

/** The grey text at the right of a panel's header. */
export const panelNote = (id: PanelId, text: string) => {
  panels[id].querySelector('.note').textContent = text
}

// ---- docks ----

function place() {
  document.body.classList.toggle('phone', phone.matches)
  if (phone.matches) placeInSheet()
  else placeInDocks()
}

function placeInDocks() {
  $('workspace').prepend($('rail'))
  for (const dock of DOCKS) {
    const ids = layout.docks[dock]
    const sash = element(`<div class="sash ${dock === 'bottom' ? 'across' : 'down'}"></div>`)
    sash.onpointerdown = (e) => resizeDock(e, dock)
    $(dock).replaceChildren(sash, ...ids.map((id) => panels[id]))
    $(dock).hidden = !ids.length || !!layout.closed[dock]
    const allCollapsed = ids.every((id) => layout.collapsed[id])
    const size = layout.size[dock]
    if (dock === 'bottom') $(dock).style.height = size && !allCollapsed ? `${size}px` : ''
    else $(dock).style.width = `${size}px`
    ids.forEach((id, i) => placePanel(id, dock, i === ids.length - 1))
    placeEdge(dock)
  }
  $('paletteBody').classList.toggle('wide', layout.docks.bottom.includes('palette'))
}

function placePanel(id: PanelId, dock: Dock, last: boolean) {
  const panel = panels[id]
  const collapsed = !!layout.collapsed[id]
  const share = layout.share[id]
  panel.classList.toggle('collapsed', collapsed)
  panel.querySelector('.name').setAttribute('aria-expanded', String(!collapsed))
  panel.style.flex = share && !collapsed && !last ? `0 1 ${share}px` : ''
  const sash = panel.querySelector<HTMLElement>('.sash')
  sash.className = `sash ${dock === 'bottom' ? 'down' : 'across'}`
  sash.hidden = last
  sash.onpointerdown = (e) => resizePanel(e, id, dock)
}

// the small tab at the edge of the canvas that hides and shows a whole dock
function placeEdge(dock: Dock) {
  const button = all('.edge').find((edge) => edge.dataset.dock === dock)
  const open = !layout.closed[dock]
  const arrows = { left: ['left', 'right'], right: ['right', 'left'], bottom: ['down', 'up'] }
  button.hidden = !layout.docks[dock].length
  button.innerHTML = icon(arrows[dock][open ? 0 : 1], 10)
  button.title = `${open ? 'Hide' : 'Show'} the ${dock} panels`
  button.setAttribute('aria-label', button.title)
  button.onclick = () => change(() => (layout.closed[dock] = open))
}

function change(action: () => unknown) {
  action()
  store.set('layout', layout)
  place()
}

function collapse(id: PanelId) {
  change(() => (layout.collapsed[id] = !layout.collapsed[id]))
}

function movePanel(id: PanelId, dock: Dock, position = Number.POSITIVE_INFINITY) {
  change(() => {
    for (const other of DOCKS) {
      const index = layout.docks[other].indexOf(id)
      if (index < 0) continue
      layout.docks[other].splice(index, 1)
      if (other === dock && index < position) position--
    }
    layout.docks[dock].splice(position, 0, id)
    layout.closed[dock] = false
    delete layout.share[id]
    // the palette is happy with two rows; anything else at the bottom needs more height
    const tall = layout.docks.bottom.some((panel) => panel !== 'palette')
    if (!tall) layout.size.bottom = 0
    else if (layout.size.bottom < 200) layout.size.bottom = 220
  })
}

// ---- dragging ----

// follows the pointer from a pointerdown until it is released
function follow(e: PointerEvent, move: (e: PointerEvent) => void, end: () => void) {
  e.preventDefault()
  const handle = e.currentTarget as HTMLElement
  handle.setPointerCapture(e.pointerId)
  handle.classList.add('active')
  handle.onpointermove = move
  handle.onpointerup = handle.onpointercancel = () => {
    handle.onpointermove = handle.onpointerup = handle.onpointercancel = null
    handle.classList.remove('active')
    end()
  }
}

function resizeDock(e: PointerEvent, dock: Dock) {
  const box = $(dock).getBoundingClientRect()
  const bottom = dock === 'bottom'
  const kind = bottom ? 'bottom' : 'side'
  const largest = bottom ? innerHeight * 0.6 : innerWidth * 0.4
  const before = layout.size[dock]
  let closing = false
  follow(
    e,
    (now) => {
      const wanted = {
        left: box.width + now.clientX - e.clientX,
        right: box.width + e.clientX - now.clientX,
        bottom: box.height + e.clientY - now.clientY,
      }[dock]
      closing = wanted < CLOSE_AT[kind]
      layout.size[dock] = Math.round(Math.max(SMALLEST[kind], Math.min(largest, wanted)))
      $(dock).style[bottom ? 'height' : 'width'] = `${layout.size[dock]}px`
      $(dock).classList.toggle('closing', closing)
    },
    () => {
      $(dock).classList.remove('closing')
      change(() => {
        if (!closing) return
        layout.closed[dock] = true
        layout.size[dock] = before
      })
    },
  )
}

function resizePanel(e: PointerEvent, id: PanelId, dock: Dock) {
  const panel = panels[id]
  const bottom = dock === 'bottom'
  const before = bottom ? panel.offsetWidth : panel.offsetHeight
  follow(
    e,
    (now) => {
      const moved = bottom ? now.clientX - e.clientX : now.clientY - e.clientY
      layout.share[id] = Math.max(bottom ? 120 : HEADER * 2, before + moved)
      panel.style.flex = `0 1 ${layout.share[id]}px`
    },
    () => change(() => {}),
  )
}

function clearTarget() {
  for (const mark of all('.drop-zone, .drop-line')) mark.remove()
}

function mark(className: string, left: number, top: number, width: number, height: number) {
  const mark = document.createElement('div')
  mark.className = className
  Object.assign(mark.style, {
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
  })
  document.body.append(mark)
}

// where a panel dropped at (x, y) would go, shown on screen: [dock, position], or null
function dropTarget(x: number, y: number): [Dock, number] | null {
  clearTarget()
  for (const dock of DOCKS) {
    if ($(dock).hidden) continue
    const box = $(dock).getBoundingClientRect()
    if (x < box.left || x > box.right || y < box.top || y > box.bottom) continue
    const across = dock === 'bottom'
    const boxes = layout.docks[dock].map((id) => panels[id].getBoundingClientRect())
    const next = boxes.findIndex((b) =>
      across ? x < b.left + b.width / 2 : y < b.top + b.height / 2,
    )
    const position = next < 0 ? boxes.length : next
    const beside = boxes[Math.min(position, boxes.length - 1)]
    mark('drop-zone', box.left, box.top, box.width, box.height)
    if (across) {
      const at = next < 0 ? beside.right : beside.left
      mark('drop-line', Math.min(at, box.right - 3), box.top, 3, box.height)
    } else {
      const at = next < 0 ? beside.bottom : beside.top
      mark('drop-line', box.left, Math.min(at, box.bottom - 3), box.width, 3)
    }
    return [dock, position]
  }
  // a closed or empty dock is reached through the edge of the canvas
  const stage = $('stage').getBoundingClientRect()
  const band = 96
  if (y < stage.top || y > stage.bottom || x < stage.left || x > stage.right) return null
  if (x < stage.left + band) {
    mark('drop-zone', stage.left, stage.top, band, stage.height)
    return ['left', Number.POSITIVE_INFINITY]
  }
  if (x > stage.right - band) {
    mark('drop-zone', stage.right - band, stage.top, band, stage.height)
    return ['right', Number.POSITIVE_INFINITY]
  }
  if (y > stage.bottom - band) {
    mark('drop-zone', stage.left, stage.bottom - band, stage.width, band)
    return ['bottom', Number.POSITIVE_INFINITY]
  }
  return null
}

// drags a panel by its header; returns whether the last press was a drag and not a click
function makeDraggable(id: PanelId, header: HTMLElement) {
  let dragged = false
  header.onpointerdown = (e) => {
    dragged = false
    if (phone.matches || e.button || (e.target as Element).closest('.options')) return
    let label: HTMLElement | null = null
    let target: ReturnType<typeof dropTarget> = null
    const move = (now: PointerEvent) => {
      if (!label) {
        if (Math.hypot(now.clientX - e.clientX, now.clientY - e.clientY) < 6) return
        dragged = true
        label = element(`<div class="drag-label">${NAMES[id]}</div>`)
        document.body.append(label)
        panels[id].classList.add('dragging')
      }
      label.style.left = `${now.clientX + 12}px`
      label.style.top = `${now.clientY + 12}px`
      target = dropTarget(now.clientX, now.clientY)
    }
    const stop = new AbortController()
    const end = (drop: boolean) => {
      stop.abort()
      label?.remove()
      panels[id].classList.remove('dragging')
      clearTarget()
      if (drop && dragged && target) movePanel(id, ...target)
    }
    const { signal } = stop
    addEventListener('pointermove', move, { signal })
    addEventListener('pointerup', () => end(true), { signal })
    addEventListener('pointercancel', () => end(false), { signal })
    addEventListener(
      'keydown',
      (key) => {
        if (key.key !== 'Escape') return
        key.stopPropagation()
        end(false)
      },
      { signal, capture: true },
    )
  }
  return () => dragged
}

// ---- headers ----

function optionButtons(id: PanelId) {
  const button = (text: string, action: () => void) => {
    const item = document.createElement('button')
    item.type = 'button'
    item.textContent = text
    item.onclick = action
    return item
  }
  const here = DOCKS.find((dock) => layout.docks[dock].includes(id))
  return [
    ...DOCKS.filter((dock) => dock !== here).map((dock) =>
      button(`Move to the ${dock}`, () => movePanel(id, dock)),
    ),
    button(layout.collapsed[id] ? 'Expand' : 'Collapse', () => collapse(id)),
  ]
}

function build(id: PanelId) {
  const panel = document.querySelector<HTMLElement>(`[data-panel="${id}"]`)
  const body = element('<div class="body"></div>')
  body.append(...panel.childNodes)
  const header = element(
    `<div class="header"><button type="button" class="name">${icon('right', 12)}${NAMES[id]}</button><span class="note"></span><details class="menu options"><summary title="Move or collapse" aria-label="${NAMES[id]}: panel options">${icon('more', 16)}</summary><div class="menu-list"></div></details></div>`,
  )
  panel.append(header, body, element('<div class="sash"></div>'))
  panels[id] = panel
  const wasDragged = makeDraggable(id, header)
  header.querySelector<HTMLElement>('.name').onclick = () => {
    if (!wasDragged() && !phone.matches) collapse(id)
  }
  const menu = header.querySelector('details')
  menu.addEventListener('toggle', () => {
    if (menu.open) menu.querySelector('.menu-list').replaceChildren(...optionButtons(id))
  })
}

// ---- phone ----

type Tab = 'size' | 'style' | 'adjust' | 'draw' | 'palette'
const TABS: [Tab, string, string][] = [
  ['size', 'Size', 'size'],
  ['style', 'Style', 'image'],
  ['adjust', 'Adjust', 'sliders'],
  ['draw', 'Draw', 'pen'],
  ['palette', 'Palette', 'palette'],
]
let tab: Tab = 'size'
let sheetOpen = true

function placeInSheet() {
  $('tabs').before($('rail'), ...Object.values(panels))
  for (const panel of Object.values(panels)) {
    panel.classList.remove('collapsed')
    panel.style.flex = ''
  }
  $('paletteBody').classList.remove('wide')
  showTab()
}

function showTab() {
  document.body.classList.toggle('sheet-closed', !sheetOpen)
  for (const button of all('#tabs button')) {
    const on = sheetOpen && button.dataset.tab === tab
    button.classList.toggle('on', on)
    button.setAttribute('aria-pressed', String(on))
  }
  $('rail').classList.toggle('shown', tab === 'draw')
  for (const [id, panel] of Object.entries(panels)) {
    panel.classList.toggle('shown', id === tab || (id === 'used' && tab === 'palette'))
  }
}

function initSheet() {
  $('tabs').innerHTML = TABS.map(
    ([id, name, drawing]) =>
      `<button type="button" data-tab="${id}">${icon(drawing, 20)}${name}</button>`,
  ).join('')
  for (const button of all('#tabs button')) {
    button.onclick = () => {
      // tapping the open tab again folds the sheet away
      sheetOpen = !sheetOpen || button.dataset.tab !== tab
      tab = button.dataset.tab as Tab
      showTab()
    }
  }
  $('grab').onpointerdown = (e) => {
    const before = $('sheet').offsetHeight
    let closing = false
    follow(
      e,
      (now) => {
        const height = before + e.clientY - now.clientY
        closing = height < 150
        $('sheet').style.setProperty(
          '--sheet',
          `${Math.round(Math.max(170, Math.min(innerHeight * 0.65, height)))}px`,
        )
      },
      () => {
        if (!closing) return
        sheetOpen = false
        $('sheet').style.removeProperty('--sheet')
        showTab()
      },
    )
  }
}

// ---- used by the rest of the interface ----

/** Makes sure a panel can be seen, whatever hides it. */
export function revealPanel(id: 'adjust') {
  if (phone.matches) {
    tab = id
    sheetOpen = true
    return showTab()
  }
  maximise(false)
  const dock = DOCKS.find((name) => layout.docks[name].includes(id))
  if (!layout.closed[dock] && !layout.collapsed[id]) return
  change(() => {
    layout.closed[dock] = false
    layout.collapsed[id] = false
  })
}

export const isMaximised = () => document.body.classList.contains('maximised')

/** The canvas alone on screen, without tools and panels. */
export function maximise(on = !isMaximised()) {
  const changed = on !== isMaximised()
  document.body.classList.toggle('maximised', on)
  const button = $('maximise')
  button.innerHTML = icon(on ? 'restore' : 'maximise')
  button.title = on ? 'Show the panels (F)' : 'Maximise the canvas (F)'
  button.setAttribute('aria-label', button.title)
  button.classList.toggle('on', on)
  if (changed) fit()
}

export function initPanels() {
  for (const id of Object.keys(NAMES)) build(id as PanelId)
  initSheet()
  $('maximise').onclick = () => maximise()
  maximise(false)
  $('resetLayout').onclick = () => change(() => (layout = defaultLayout()))
  phone.addEventListener('change', place)
  place()
}
