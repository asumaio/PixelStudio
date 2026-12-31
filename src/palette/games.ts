/** The palettes: wplace, and the ones the person adds. */
import { store } from '../storage/local-store'
import type { Game } from '../types'

// "free" = how many of the first colours need no purchase, "cool" = seconds between two pixels
const splitColors = (list: string) => list.split(' ')

const WPLACE_FREE = splitColors(
  '000000 3c3c3c 787878 d2d2d2 ffffff 600018 ed1c24 ff7f27 f6aa09 f9dd3b fffabc 0eb968 13e67b 87ff5e 0c816e 10aea6 13e1be 60f7f2 28509e 4093e4 6b50f6 99b1fb 780c99 aa38b9 e09ff9 cb007a ec1f80 f38da9 684634 95682a f8b277',
)

const WPLACE_PAID = splitColors(
  'aaaaaa a50e1e fa8072 e45c1a 9c8431 c5ad31 e8d45f 4a6b3a 5a944a 84c573 0f799f bbfaf2 7dc7ff 4d31b8 4a4284 7a71c4 b5aef1 9b5249 d18078 fab6a4 dba463 7b6352 9c846b d6b594 d18051 ffc5a5 6d643f 948c6b cdc59e 333941 6d758d b3b9d1',
)

/** Seconds between two pixels, for the time estimate, when a palette does not say. */
const COOLDOWN = 30

/** Palettes offered by older versions: projects made with them bring theirs back. */
const LEGACY: Record<string, { name: string; hex: string[] }> = {
  ppEarth: {
    name: 'PixelPlanet · Earth',
    hex: splitColors(
      'ffffff e4e4e4 c4c4c4 888888 4e4e4e 000000 f4b3ae ffa7d1 ff54b2 ff6565 e50000 9a0000 fea460 e59500 a06a42 604028 f5dfb0 fff889 e5d900 94e044 02be01 688338 006513 cae3ff 00d3dd 0083c7 0000ea 191973 cf6ee4 820080',
    ),
  },
  ppMoon: {
    name: 'PixelPlanet · Moon',
    hex: splitColors(
      '312e2f 635c5a 81776b c6b5a5 ffedd4 96567a ca7091 60434f 884f5e af6567 c37c6b dd997e e9b58c c68b5b 8c594a 5e443f e1ad56 f8cf8e efdc76 cebe55 9d9f37 72792b 515e2e 45644f 508657 bbd18a 5b546c 6a7189 7a949c aed7b9',
    ),
  },
  pixelcanvas: {
    name: 'PixelCanvas.io',
    hex: splitColors(
      'ffffff e4e4e4 888888 222222 ffa7d1 e50000 e59500 a06a42 e5d900 94e044 02be01 00d3dd 0083c7 0000ea cf6ee4 820080',
    ),
  },
}

/** The palettes added by the person, as they are saved. */
export type SavedPalettes = Record<string, { name: string; hex: string[] }>

export const GAMES: Record<string, Game> = {
  wplace: {
    name: 'wplace',
    hex: WPLACE_FREE.concat(WPLACE_PAID),
    free: WPLACE_FREE.length,
    cool: COOLDOWN,
  },
}

const isHex = (hex: unknown): hex is string[] =>
  Array.isArray(hex) && hex.length > 1 && hex.every((h) => /^[0-9a-f]{6}$/.test(h))

function saveAll() {
  const own = Object.entries(GAMES).filter(([id]) => id !== 'wplace')
  store.set('palettes', Object.fromEntries(own.map(([id, { name, hex }]) => [id, { name, hex }])))
}

/** Adds or changes a palette; returns its id. */
export function savePalette(name: string, hex: string[], id = `own${Date.now()}`) {
  GAMES[id] = { name, hex, cool: COOLDOWN }
  saveAll()
  return id
}

export function deletePalette(id: string) {
  delete GAMES[id]
  saveAll()
}

// the single custom palette of older versions
function oldCustom(id: string) {
  const hex = id === 'custom' ? store.get('custom') : null
  return isHex(hex) ? { name: 'My palette', hex } : null
}

/** The palette a project was made with, added when this browser does not have it. */
export function paletteOfProject(id: string, saved?: { name: string; hex: string[] }) {
  const palette = isHex(saved?.hex) ? saved : (LEGACY[id] ?? oldCustom(id))
  if (id === 'wplace' || !palette) return GAMES[id] ? id : 'wplace'
  const same = Object.keys(GAMES).find((key) => GAMES[key].hex.join() === palette.hex.join())
  return same ?? savePalette(String(palette.name).slice(0, 30), palette.hex)
}

for (const [id, { name, hex }] of Object.entries((store.get('palettes') ?? {}) as SavedPalettes)) {
  if (isHex(hex)) GAMES[id] = { name: String(name), hex, cool: COOLDOWN }
}

/** The palette in use the last time. */
export const lastPalette = () => paletteOfProject(store.get('game') ?? 'wplace')
