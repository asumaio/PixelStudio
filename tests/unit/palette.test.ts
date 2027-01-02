import { describe, expect, it } from 'vitest'
import { GAMES } from '../../src/app/palette/games'
import { labDistance, rgbToLab } from '../../src/engine/color/space'

describe('game palettes', () => {
  it.each(Object.entries(GAMES))('%s has valid, distinct colours', (_id, game) => {
    for (const hex of game.hex) expect(hex).toMatch(/^[0-9a-f]{6}$/i)
    expect(new Set(game.hex).size).toBe(game.hex.length)
  })
})

describe('rgbToLab', () => {
  it('maps black and white to the ends of the lightness axis', () => {
    expect(rgbToLab(0, 0, 0)[0]).toBeCloseTo(0, 3)
    expect(rgbToLab(255, 255, 255)[0]).toBeCloseTo(1, 3)
  })

  it('gives identical colours no distance', () => {
    expect(labDistance(rgbToLab(12, 200, 90), rgbToLab(12, 200, 90))).toBe(0)
  })
})
