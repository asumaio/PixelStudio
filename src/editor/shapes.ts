/** Pixels covered by brushes, lines and shapes, and flood fill. */

import { redither } from '../dither/apply'
import { state } from '../state'
import type { Cell } from '../types'
import { $ } from '../ui/dom'
import { inside, setDots, setPixel } from './history'
import { colorAt } from './view'

// adds the pixels of a square brush centred on x, y
function stamp(pixels: Set<number>, x: number, y: number) {
  const half = Math.floor((state.brushSize - 1) / 2)
  for (let j = 0; j < state.brushSize; j++) {
    for (let i = 0; i < state.brushSize; i++) {
      const px = x - half + i
      const py = y - half + j
      if (inside(px, py)) pixels.add(py * state.artWidth + px)
    }
  }
}

function addLine(pixels: Set<number>, a: Cell, b: Cell) {
  const steps = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1)
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(a[0] + ((b[0] - a[0]) * i) / steps)
    const y = Math.round(a[1] + ((b[1] - a[1]) * i) / steps)
    stamp(pixels, x, y)
  }
}

// pixels of the line, rectangle or ellipse from a to b
export function shapePixels(a: Cell, b: Cell) {
  const pixels = new Set<number>()
  if (state.tool === 'line') {
    addLine(pixels, a, b)
    return pixels
  }
  const left = Math.min(a[0], b[0])
  const right = Math.max(a[0], b[0])
  const top = Math.min(a[1], b[1])
  const bottom = Math.max(a[1], b[1])
  const centerX = (left + right + 1) / 2
  const centerY = (top + bottom + 1) / 2
  const radiusX = (right - left + 1) / 2
  const radiusY = (bottom - top + 1) / 2
  // is x, y inside the shape shrunk by `inset` pixels?
  const within = (x: number, y: number, inset: number) => {
    if (state.tool === 'rect') {
      return x >= left + inset && x <= right - inset && y >= top + inset && y <= bottom - inset
    }
    if (radiusX <= inset || radiusY <= inset) return false
    const dx = (x + 0.5 - centerX) / (radiusX - inset)
    const dy = (y + 0.5 - centerY) / (radiusY - inset)
    return dx ** 2 + dy ** 2 <= 1
  }
  for (let y = Math.max(0, top); y <= Math.min(state.artHeight - 1, bottom); y++) {
    for (let x = Math.max(0, left); x <= Math.min(state.artWidth - 1, right); x++) {
      const onOutline = state.filledShapes || !within(x, y, state.brushSize)
      if (within(x, y, 0) && onOutline) pixels.add(y * state.artWidth + x)
    }
  }
  return pixels
}

// The pixels with the colour of `start`: the connected area, or every one when "whole image" is on.
export function sameColorPixels(start: number) {
  const from = colorAt(start)
  const count = state.artWidth * state.artHeight
  const found: number[] = []
  if (state.wholeImage) {
    for (let i = 0; i < count; i++) if (colorAt(i) === from) found.push(i)
    return found
  }
  const seen = new Uint8Array(count)
  const stack = [start]
  while (stack.length) {
    const i = stack.pop()
    if (seen[i] || colorAt(i) !== from) continue
    seen[i] = 1
    found.push(i)
    if (i % state.artWidth) stack.push(i - 1)
    if (i % state.artWidth < state.artWidth - 1) stack.push(i + 1)
    if (i >= state.artWidth) stack.push(i - state.artWidth)
    if (i < count - state.artWidth) stack.push(i + state.artWidth)
  }
  return found
}

// bucket fill from pixel `start`
export function floodFill(start: number, color: number) {
  if (colorAt(start) === color) return
  for (const i of sameColorPixels(start)) setPixel(i, color)
}

// pencil or eraser from a to b
export function brushLine(a: Cell, b: Cell) {
  const pixels = new Set<number>()
  addLine(pixels, a, b)
  const color = state.tool === 'erase' ? -1 : state.currentColor
  for (const i of pixels) {
    setPixel(i, color)
    if (state.mirrorMode) {
      const x = i % state.artWidth
      setPixel(i - x + (state.artWidth - 1 - x), color)
    }
  }
}

// dots brush: marks the dithering mask along a to b
export function brushDots(a: Cell, b: Cell) {
  const radius = +$('dsize').value / 2
  const steps = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1)
  for (let k = 0; k <= steps; k += Math.max(1, radius / 3)) {
    const cx = a[0] + ((b[0] - a[0]) * k) / steps
    const cy = a[1] + ((b[1] - a[1]) * k) / steps
    const yEnd = Math.min(state.artHeight - 1, cy + radius)
    const xEnd = Math.min(state.artWidth - 1, cx + radius)
    for (let y = Math.max(0, Math.floor(cy - radius)); y <= yEnd; y++) {
      for (let x = Math.max(0, Math.floor(cx - radius)); x <= xEnd; x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= radius * radius) {
          setDots(y * state.artWidth + x, state.brushAddsDots ? 1 : 2)
        }
      }
    }
  }
  redither()
}
