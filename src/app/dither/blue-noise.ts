/**
 * A blue noise threshold tile, built with the void-and-cluster method: every new dot goes where the
 * dots so far are furthest apart, so the grain is even and has no visible pattern.
 */

const SIZE = 32
const CELLS = SIZE * SIZE
const SIGMA = 1.9

// how much a dot crowds a cell at each offset, wrapping around the edges of the tile
const CROWDING = Float64Array.from({ length: CELLS }, (_, i) => {
  const x = i % SIZE
  const y = (i / SIZE) | 0
  const dx = Math.min(x, SIZE - x)
  const dy = Math.min(y, SIZE - y)
  return Math.exp(-(dx * dx + dy * dy) / (2 * SIGMA * SIGMA))
})

let tile: Float32Array | null = null

function build() {
  const thresholds = new Float32Array(CELLS)
  const crowd = new Float64Array(CELLS)
  const taken = new Uint8Array(CELLS)
  for (let rank = 0; rank < CELLS; rank++) {
    let best = -1
    for (let i = 0; i < CELLS; i++) {
      if (!taken[i] && (best < 0 || crowd[i] < crowd[best])) best = i
    }
    taken[best] = 1
    thresholds[best] = (rank + 0.5) / CELLS
    const bx = best % SIZE
    const by = (best / SIZE) | 0
    for (let i = 0; i < CELLS; i++) {
      const dx = ((i % SIZE) - bx + SIZE) % SIZE
      const dy = (((i / SIZE) | 0) - by + SIZE) % SIZE
      crowd[i] += CROWDING[dy * SIZE + dx]
    }
  }
  return thresholds
}

// the threshold (0..1) of the pixel at x, y
export function blueNoise(x: number, y: number) {
  tile ??= build()
  return tile[(y % SIZE) * SIZE + (x % SIZE)]
}
