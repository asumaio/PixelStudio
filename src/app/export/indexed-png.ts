/**
 * Writes an indexed PNG: the file holds the palette colours themselves and one number per pixel, so
 * the colours are exact and the file is much smaller than a full-colour one.
 */

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let value = n
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
  return value >>> 0
})

export function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 255] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

// a PNG chunk: length, type, data and checksum of the last two
function chunk(type: string, data: Uint8Array) {
  const result = new Uint8Array(data.length + 12)
  const view = new DataView(result.buffer)
  view.setUint32(0, data.length)
  result.set(
    [...type].map((letter) => letter.charCodeAt(0)),
    4,
  )
  result.set(data, 8)
  view.setUint32(data.length + 8, crc32(result.subarray(4, data.length + 8)))
  return result
}

async function deflate(data: Uint8Array<ArrayBuffer>) {
  const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/**
 * `pixels` are palette indices, -1 = transparent; each becomes `scale` x `scale` pixels.
 * `palette` is [[r, g, b], ...] and may hold at most 255 of the colours in use.
 */
export async function indexedPng(
  pixels: ArrayLike<number>,
  width: number,
  height: number,
  palette: number[][],
  scale = 1,
): Promise<Uint8Array<ArrayBuffer>> {
  // entry 0 is transparent; only the colours in use follow it
  const used: number[] = []
  const entryOf = new Map<number, number>([[-1, 0]])
  for (let i = 0; i < width * height; i++) {
    if (!entryOf.has(pixels[i])) entryOf.set(pixels[i], used.push(pixels[i]))
  }

  const rowLength = width * scale + 1 // the first byte of a row is its filter: none
  const rows = new Uint8Array(rowLength * height * scale)
  for (let y = 0; y < height; y++) {
    const start = y * scale * rowLength
    for (let x = 0; x < width; x++) {
      const entry = entryOf.get(pixels[y * width + x])!
      rows.fill(entry, start + 1 + x * scale, start + 1 + (x + 1) * scale)
    }
    for (let copy = 1; copy < scale; copy++) {
      rows.copyWithin(start + copy * rowLength, start, start + rowLength)
    }
  }

  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, width * scale)
  view.setUint32(4, height * scale)
  header[8] = 8 // bits per pixel
  header[9] = 3 // indexed colour

  const colours = new Uint8Array((used.length + 1) * 3)
  used.forEach((colour, i) => colours.set(palette[colour], (i + 1) * 3))

  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('PLTE', colours),
    chunk('tRNS', new Uint8Array([0])),
    chunk('IDAT', await deflate(rows)),
    chunk('IEND', new Uint8Array(0)),
  ]
  const file = new Uint8Array(parts.reduce((total, part) => total + part.length, 0))
  let offset = 0
  for (const part of parts) {
    file.set(part, offset)
    offset += part.length
  }
  return file
}
