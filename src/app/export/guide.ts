/** The painting guide: coordinates, numbered pixels and a colour key. */

import { colorAt } from '../editor/view'
import { state } from '../state'

export function drawNumbers(
  context: CanvasRenderingContext2D,
  numberOf,
  cell: number,
  margin: number,
) {
  context.font = `${Math.floor(cell * 0.5)}px monospace`
  for (let i = 0; i < state.artWidth * state.artHeight; i++) {
    const color = colorAt(i)
    if (color < 0) continue
    const [r, g, b] = state.paletteRgb[color]
    context.fillStyle = r * 0.3 + g * 0.6 + b * 0.1 > 130 ? '#000' : '#fff'
    context.fillText(
      numberOf.get(color),
      margin + ((i % state.artWidth) + 0.5) * cell,
      margin + (((i / state.artWidth) | 0) + 0.5) * cell,
    )
  }
}

// grid lines with a coordinate every 10
export function drawRulers(context: CanvasRenderingContext2D, cell: number, margin: number) {
  context.font = '11px sans-serif'
  context.fillStyle = '#000'
  for (const [lines, length, vertical] of <[number, number, boolean][]>[
    [state.artWidth, state.artHeight, true],
    [state.artHeight, state.artWidth, false],
  ]) {
    for (let i = 0; i <= lines; i++) {
      context.strokeStyle = i % 10 ? '#0003' : '#e0007a'
      context.beginPath()
      const at = margin + i * cell
      if (vertical) {
        context.moveTo(at, margin)
        context.lineTo(at, margin + length * cell)
        if (!(i % 10)) context.fillText(String(i), at, margin / 2)
      } else {
        context.moveTo(margin, at)
        context.lineTo(margin + length * cell, at)
        if (!(i % 10)) context.fillText(String(i), margin / 2, at)
      }
      context.stroke()
    }
  }
}

// "number: pixel count" next to a square of each colour, 6 per row
export function drawColorKey(
  context: CanvasRenderingContext2D,
  list: [number, number][],
  top: number,
) {
  context.textAlign = 'left'
  context.font = '13px monospace'
  list.forEach(([color, n], i) => {
    const x = 10 + (i % 6) * 118
    const y = top + Math.floor(i / 6) * 24
    context.fillStyle = `#${state.paletteHex[color]}`
    context.fillRect(x, y, 18, 18)
    context.strokeRect(x, y, 18, 18)
    context.fillStyle = '#000'
    context.fillText(`${i + 1}: ${n}`, x + 24, y + 9)
  })
}
