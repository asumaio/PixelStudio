/** The text tool: straight or around a circle. */

import { commitStroke, inside, setPixel } from '../editor/history'
import { setTool } from '../editor/toolbar'
import { draw, paint } from '../editor/view'
import { state } from '../state'
import type { Cell } from '../types'
import { $, showSliderValue } from '../ui/dom'
import { ACCENTS, FONT, NARROW_GLYPHS } from './font'

const sliderValue = (id: string) => +$(id).value

// the typed text as glyphs: { lines, shift, columns, width }
function layoutGlyphs(unit: number, thickness: number) {
  return [...$('tText').value.toUpperCase()]
    .map((character) => {
      const [letter, ...marks] = character.normalize('NFD')
      if (!(letter in FONT)) return null
      const columns = NARROW_GLYPHS[letter] ?? 4
      let shift = 0
      if (letter === 'I' || letter === ',') shift = 1
      else if (".!:'".includes(letter)) shift = 2
      const lines = FONT[letter]
        .split('|')
        .filter(Boolean)
        .map((line) => line.split(' ').map((point) => [+point[0], +point[1]]))
      for (const mark of marks) lines.push(...(ACCENTS[mark] || []))
      const width = letter === ' ' ? columns * unit : columns * unit + thickness
      return { lines, shift, columns, width }
    })
    .filter(Boolean)
}

// adds the pixels of a segment from a to b
function addSegment(pixels: Set<number>, a: Cell, b: Cell, thickness: number) {
  const dot = (x: number, y: number) => {
    if (inside(x, y)) pixels.add(y * state.artWidth + x)
  }
  if (thickness === 1) {
    // Bresenham's line
    let [x, y] = a.map(Math.floor)
    const [endX, endY] = b.map(Math.floor)
    const dx = Math.abs(endX - x)
    const dy = -Math.abs(endY - y)
    const stepX = x < endX ? 1 : -1
    const stepY = y < endY ? 1 : -1
    let error = dx + dy
    for (;;) {
      dot(x, y)
      if (x === endX && y === endY) break
      const doubled = 2 * error
      if (doubled >= dy) {
        error += dy
        x += stepX
      }
      if (doubled <= dx) {
        error += dx
        y += stepY
      }
    }
    return
  }
  // thick line: every pixel whose centre is within the radius of the segment
  const radius = thickness / 2
  const vx = b[0] - a[0]
  const vy = b[1] - a[1]
  const length = vx * vx + vy * vy
  for (let y = Math.floor(Math.min(a[1], b[1]) - radius); y <= Math.max(a[1], b[1]) + radius; y++) {
    const xEnd = Math.max(a[0], b[0]) + radius
    for (let x = Math.floor(Math.min(a[0], b[0]) - radius); x <= xEnd; x++) {
      const along = length
        ? Math.max(0, Math.min(1, ((x + 0.5 - a[0]) * vx + (y + 0.5 - a[1]) * vy) / length))
        : 0
      if (Math.hypot(x + 0.5 - a[0] - along * vx, y + 0.5 - a[1] - along * vy) <= radius) dot(x, y)
    }
  }
}

// the pixels of the text, straight or around a circle
export function textPixels() {
  const height = sliderValue('tH')
  const thickness = sliderValue('tT')
  const gap = sliderValue('tS')
  const radius = sliderValue('tR')
  const mode = $('tMode').value // 'line', 'top' or 'bottom' of a circle
  const unit = (height - thickness) / 6
  const pixels = new Set<number>()
  const glyphs = layoutGlyphs(unit, thickness)
  const total = glyphs.reduce((sum, glyph) => sum + glyph.width + gap, -gap)

  let position = -total / 2
  for (const glyph of glyphs) {
    const middle = position + glyph.width / 2
    position += glyph.width + gap
    let centerX = state.textX + middle
    let centerY = state.textY
    let angle = 0
    if (mode !== 'line') {
      const top = mode === 'top'
      const around = ((top ? -1 : 1) * Math.PI) / 2 + ((top ? 1 : -1) * middle) / radius
      centerX = state.textX + radius * Math.cos(around)
      centerY = state.textY + radius * Math.sin(around)
      angle = around + ((top ? 1 : -1) * Math.PI) / 2
    }
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    // glyph grid -> artwork position
    const place = ([gx, gy]: number[]): Cell => {
      const x = (gx - glyph.shift - glyph.columns / 2) * unit
      const y = (gy - 3) * unit
      let px = centerX + x * cos - y * sin
      let py = centerY + x * sin + y * cos
      if (mode === 'line') {
        // snap to the grid
        px = Math.round(px - thickness / 2) + thickness / 2
        py = Math.round(py - thickness / 2) + thickness / 2
      }
      return [px, py]
    }
    for (const line of glyph.lines) {
      for (let i = 1; i < line.length; i++) {
        addSegment(pixels, place(line[i - 1]), place(line[i]), thickness)
      }
    }
  }
  return pixels
}

export function textChanged() {
  for (const id of ['tH', 'tT', 'tS', 'tR']) showSliderValue(id)
  $('tRl').hidden = $('tMode').value === 'line'
  draw()
}

// default position and size for the current artwork
export function openText() {
  state.textX = Math.round(state.artWidth / 2)
  state.textY = Math.round(state.artHeight / 2)
  $('tH').max = String(Math.max(20, Math.round(state.artHeight / 2)))
  $('tR').max = String(Math.max(state.artWidth, state.artHeight))
  const height = Math.max(7, Math.round(Math.min(state.artWidth, state.artHeight) * 0.12))
  $('tH').value = String(height)
  $('tT').value = String(Math.max(1, Math.round(height / 6)))
  $('tS').value = String(Math.max(1, Math.round(height / 8)))
  $('tR').value = String(Math.round(Math.min(state.artWidth, state.artHeight) * 0.38))
  textChanged()
}

export function applyText() {
  state.currentStroke = new Map()
  for (const i of textPixels()) setPixel(i, state.currentColor)
  commitStroke()
  setTool('pan')
  paint()
}
