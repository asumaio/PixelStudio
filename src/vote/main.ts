/** The community vote page: shows two conversions of an image and sends which one is better. */

import '../app/styles/fonts.css'
import './vote.css'

interface Pair {
  token: string
  image: string
  credit: string
  a: string
  b: string
  yours: number
  everyone: number
}

const GOAL = 50 // votes that fill the progress bar
const ZOOM = 3
const GROUP_NAMES: Record<string, string> = {
  anime: 'Anime',
  flag: 'Flags',
  photo: 'Photos',
  cutout: 'Cut-outs',
  art: 'Paintings',
}

const $ = (selector: string) => document.querySelector(selector) as HTMLElement
const images = ['#imageA', '#original', '#imageB'].map((id) => $(id) as HTMLImageElement)
const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-choice]')]

let group = ''
let current: Pair | null = null
let request = 0 // only the newest pair asked for is shown

// a random id, so the same pair is not shown twice to the same browser
function voterId() {
  try {
    let id = localStorage.getItem('voter')
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem('voter', id)
    }
    return id
  } catch {
    return crypto.randomUUID()
  }
}
const voter = voterId()

function setBusy(busy: boolean) {
  $('#pair').setAttribute('aria-busy', String(busy))
  for (const button of buttons) button.disabled = busy
}

function load(image: HTMLImageElement, source: string) {
  return new Promise<void>((resolve, reject) => {
    image.onload = () => resolve()
    image.onerror = () => reject(new Error(source))
    image.src = source
  })
}

// Pixel art is only shown at whole multiples of its size (in screen pixels): anything else makes
// dot patterns look striped, and the vote would be about the screen instead of the conversion.
function sizeImages() {
  const [a, original, b] = images
  if (!a.naturalWidth) return
  for (const image of images) image.style.width = '0'
  const box = (a.parentElement as HTMLElement).clientWidth
  const height = window.innerHeight * (window.innerWidth > 800 ? 0.6 : 0.36)
  const density = window.devicePixelRatio || 1
  const room = Math.min(box, (height * a.naturalWidth) / a.naturalHeight)
  const scale = Math.max(1, Math.floor((room * density) / a.naturalWidth))
  const width = Math.min(box, (a.naturalWidth * scale) / density)
  for (const image of [a, b]) image.style.width = `${width}px`
  original.style.width = `${Math.min(width, (original.parentElement as HTMLElement).clientWidth)}px`
}

async function showNextPair() {
  const id = ++request
  setBusy(true)
  zoomOut()
  try {
    const response = await fetch(`../api/vote/pair?voter=${voter}&group=${group}`)
    const pair = await response.json()
    if (!response.ok) throw new Error(pair.error)
    if (id !== request) return
    const folder = `./${pair.image}`
    await Promise.all([
      load(images[0], `${folder}/${pair.a}.png`),
      load(images[1], `${folder}/original.webp`),
      load(images[2], `${folder}/${pair.b}.png`),
    ])
    if (id !== request) return
    current = pair
    sizeImages()
    $('#credit').textContent = `Image: ${pair.credit}`
    $('#counts').textContent = `${pair.yours} votes by you · ${pair.everyone} by everyone`
    $('#fill').style.width = `${Math.min(100, (pair.yours / GOAL) * 100)}%`
    setBusy(false)
  } catch (error) {
    if (id !== request) return
    current = null
    $('#message').textContent =
      error instanceof Error && error.message ? error.message : 'Voting is not available right now.'
  }
}

async function vote(choice: string) {
  if (!current || buttons[0].disabled) return
  const { token } = current
  setBusy(true)
  $('#message').textContent = ''
  try {
    const response = await fetch('../api/vote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, choice }),
    })
    if (!response.ok) $('#message').textContent = (await response.json()).error
  } catch {
    $('#message').textContent = 'Your vote could not be sent. Check your connection.'
  }
  await showNextPair()
}

// ---- zoom: the three pictures together, so the same spot can be compared

function zoomOut() {
  $('#pair').classList.remove('zoomed')
  for (const image of images) image.style.transform = ''
}

function zoomAt(event: PointerEvent, view: HTMLElement) {
  const image = view.querySelector('img') as HTMLImageElement
  const box = image.getBoundingClientRect()
  // where the pointer is on the picture as it would be without zoom
  const parent = view.getBoundingClientRect()
  const left = parent.left + (parent.width - image.offsetWidth) / 2
  const x = Math.max(0, Math.min(1, (event.clientX - left) / image.offsetWidth))
  const y = Math.max(0, Math.min(1, (event.clientY - parent.top) / (box.height / currentZoom())))
  for (const each of images) {
    each.style.transformOrigin = `${x * 100}% ${y * 100}%`
    each.style.transform = `scale(${ZOOM})`
  }
}

const currentZoom = () => ($('#pair').classList.contains('zoomed') ? ZOOM : 1)

for (const view of document.querySelectorAll<HTMLElement>('.view')) {
  view.addEventListener('click', (event) => {
    if ($('#pair').classList.contains('zoomed')) return zoomOut()
    zoomAt(event as PointerEvent, view)
    $('#pair').classList.add('zoomed')
  })
  view.addEventListener('pointermove', (event) => {
    if ($('#pair').classList.contains('zoomed')) zoomAt(event, view)
  })
}

// ---- controls

for (const button of buttons) {
  button.addEventListener('click', () => vote(button.dataset.choice as string))
}

const KEYS: Record<string, string> = { ArrowLeft: 'a', ArrowRight: 'b', ArrowDown: 'tie' }
window.addEventListener('keydown', (event) => {
  if (!KEYS[event.key] || event.repeat) return
  event.preventDefault()
  vote(KEYS[event.key])
})
window.addEventListener('resize', sizeImages)

// one button per kind of image that has something to vote on
async function addGroups() {
  const data = await fetch('./variants.json').then((r) => r.json())
  const choices = [['', 'Everything'], ...Object.keys(data.groups).map((g) => [g, GROUP_NAMES[g]])]
  for (const [id, name] of choices) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = name
    button.classList.toggle('on', id === group)
    button.addEventListener('click', () => {
      group = id
      for (const other of $('#groups').children) other.classList.toggle('on', other === button)
      $('#message').textContent = ''
      showNextPair()
    })
    $('#groups').append(button)
  }
}

addGroups()
showNextPair()
