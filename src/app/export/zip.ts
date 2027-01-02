/** A zip file that only stores: PNG files are compressed already. */
import { crc32 } from './indexed-png'

export interface Entry {
  name: string
  data: Uint8Array
}

// bit 11: names are UTF-8
const UTF8 = 0x800

function record(size: number, values: [number, number, number][]) {
  const bytes = new Uint8Array(size)
  const view = new DataView(bytes.buffer)
  for (const [offset, length, value] of values) {
    if (length === 2) view.setUint16(offset, value, true)
    else view.setUint32(offset, value, true)
  }
  return bytes
}

export function zip(entries: Entry[]) {
  const files: Uint8Array[] = []
  const directory: Uint8Array[] = []
  let offset = 0
  for (const { name, data } of entries) {
    const path = new TextEncoder().encode(name)
    const crc = crc32(data)
    // version, flags, time and date (1 January 1980), checksum, sizes and name length
    const common = (at: number): [number, number, number][] => [
      [at, 2, 20],
      [at + 2, 2, UTF8],
      [at + 8, 2, 0x21],
      [at + 10, 4, crc],
      [at + 14, 4, data.length],
      [at + 18, 4, data.length],
      [at + 22, 2, path.length],
    ]
    files.push(record(30, [[0, 4, 0x04034b50], ...common(4)]), path, data)
    directory.push(
      record(46, [[0, 4, 0x02014b50], [4, 2, 20], ...common(6), [42, 4, offset]]),
      path,
    )
    offset += 30 + path.length + data.length
  }
  const size = directory.reduce((total, part) => total + part.length, 0)
  const end = record(22, [
    [0, 4, 0x06054b50],
    [8, 2, entries.length],
    [10, 2, entries.length],
    [12, 4, size],
    [16, 4, offset],
  ])
  return new Blob([...files, ...directory, end] as BlobPart[], { type: 'application/zip' })
}

// `name.png`, then `name (2).png` and so on
export function uniqueName(base: string, taken: Set<string>) {
  let name = `${base}.png`
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} (${n}).png`
  taken.add(name.toLowerCase())
  return name
}
