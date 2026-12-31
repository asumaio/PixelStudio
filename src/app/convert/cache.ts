/**
 * The last few conversions, so that going back to a style or size shows it at once. Two requests are
 * the same only when every setting, the palette and every byte of the image are.
 */

import type { ConvertRequest, ConvertResult } from '../../engine/types'

// results kept, and the memory their arrays may use together
const MAX_ENTRIES = 8
const MAX_BYTES = 64 * 1024 * 1024

// two independent FNV-1a hashes over the image, four bytes at a time
function hashPixels(pixels: Uint8ClampedArray) {
  const words = new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.byteLength >> 2)
  let a = 0x811c9dc5
  let b = 0x01000193
  for (let i = 0; i < words.length; i++) {
    a = Math.imul(a ^ words[i], 0x01000193)
    b = Math.imul(b ^ words[i], 0x85ebca6b)
  }
  return `${a >>> 0}.${b >>> 0}`
}

const sizeOf = (result: ConvertResult) => {
  const { indices, source, shading, blendColor, blendAmount } = result
  const arrays = [indices, source, blendColor, blendAmount]
  if (shading) arrays.push(shading.primary, shading.secondary, shading.level)
  return arrays.reduce((sum, array) => sum + (array?.byteLength ?? 0), 0)
}

export function createResultCache() {
  const entries = new Map<string, { result: ConvertResult; bytes: number }>()
  let used = 0

  // must be taken before the request is converted: the engine may change the pixels
  const keyOf = ({ pixels, width, height, scale, palette, options }: ConvertRequest) =>
    JSON.stringify([width, height, scale, palette, options, hashPixels(pixels)])

  const remove = (key: string) => {
    used -= entries.get(key).bytes
    entries.delete(key)
  }

  return {
    keyOf,
    get(key: string) {
      const entry = entries.get(key)
      if (!entry) return null
      // most recently used goes to the end
      entries.delete(key)
      entries.set(key, entry)
      // the app edits what it is given: always hand out a copy
      return structuredClone(entry.result)
    },
    set(key: string, result: ConvertResult) {
      const bytes = sizeOf(result)
      if (bytes > MAX_BYTES) return
      if (entries.has(key)) remove(key)
      entries.set(key, { result: structuredClone(result), bytes })
      used += bytes
      for (const oldest of entries.keys()) {
        if (entries.size <= MAX_ENTRIES && used <= MAX_BYTES) break
        remove(oldest)
      }
    },
  }
}
