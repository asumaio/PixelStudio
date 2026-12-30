/**
 * The .wplace template: the image and the place on the map where its top-left corner goes.
 * The layout of the file follows the one Ditherette (https://github.com/mia-cx/ditherette, MIT)
 * writes.
 */

// the wplace canvas is a Web Mercator map of 2048 x 2048 tiles, each 1000 pixels wide
const TILE = 1000
const WORLD = 2048 * TILE
const MAX_LATITUDE = 85.05112877980659

export interface Point {
  x: number
  y: number
}

function fromLatLng(latitude: number, longitude: number): Point {
  const clamped = Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, latitude))
  const radians = (clamped * Math.PI) / 180
  const mercator = Math.log(Math.tan(radians) + 1 / Math.cos(radians))
  return {
    x: Math.floor((((longitude + 180) / 360) % 1) * WORLD),
    y: Math.floor(((1 - mercator / Math.PI) / 2) * WORLD),
  }
}

export function toLatLng({ x, y }: Point) {
  return {
    latitude: (Math.atan(Math.sinh(Math.PI - (2 * Math.PI * y) / WORLD)) * 180) / Math.PI,
    longitude: (x / WORLD) * 360 - 180,
  }
}

/**
 * The canvas pixel a person means: a link to wplace (with lat and lng), or the four numbers
 * "tile x, tile y, pixel x, pixel y". Null when the text is neither.
 */
export function parsePlace(text: string): Point | null {
  const latitude = /[?&]lat=(-?\d+(?:\.\d+)?)/.exec(text)
  const longitude = /[?&]lng=(-?\d+(?:\.\d+)?)/.exec(text)
  if (latitude && longitude) return fromLatLng(+latitude[1], +longitude[1])
  const numbers = text.match(/\d+/g)?.map(Number)
  if (numbers?.length !== 4) return null
  const [tileX, tileY, x, y] = numbers
  if (tileX >= 2048 || tileY >= 2048 || x >= TILE || y >= TILE) return null
  return { x: tileX * TILE + x, y: tileY * TILE + y }
}

export function wplaceTemplate(
  name: string,
  dataUrl: string,
  width: number,
  height: number,
  origin: Point,
  id: string,
) {
  const northWest = toLatLng(origin)
  const southEast = toLatLng({ x: origin.x + width, y: origin.y + height })
  return {
    id,
    schemaVersion: '1',
    name,
    opacity: 0.5,
    image: { dataUrl, width, height },
    bounds: {
      north: northWest.latitude,
      south: southEast.latitude,
      west: northWest.longitude,
      east: southEast.longitude,
    },
    colorMetric: 'lab',
    dithering: false,
    useLegacyColors: false,
    colorPaletteMode: 'all',
    order: 0,
    locked: false,
    hasPlaced: true,
    visible: true,
  }
}
