/**
 * Access to the WebAssembly versions of the inner loops (kernels.c). A kernel works on the module's
 * own memory: arrays are copied in, the function runs, and the results are copied out.
 */

import { KERNELS } from './kernels.wasm'

type Array_ = ArrayBufferView & { length: number }

type Kernel = (...args: number[]) => number

interface Exports {
  memory: WebAssembly.Memory
  reset: Kernel
  alloc: Kernel
  [name: string]: any
}

// a module that grew beyond this is thrown away, so that one very large image does not keep the memory
const KEEP_BYTES = 256 * 1024 * 1024

let compiled: WebAssembly.Module | null = null
let instance: Exports | null = null

function load() {
  compiled ??= new WebAssembly.Module(Uint8Array.from(atob(KERNELS), (c) => c.charCodeAt(0)))
  instance ??= new WebAssembly.Instance(compiled).exports as unknown as Exports
  return instance
}

export interface Memory {
  kernels: Exports
  /** A copy of `array` in the module's memory; returns its address. */
  put(array: Array_): number
  /** Room for an array like `array`, filled with zeros. */
  room(array: Array_): number
  /** Copies the values at `address` into `array`. */
  get<T extends Array_>(address: number, array: T): T
}

const bytesOf = (array: Array_) => new Uint8Array(array.buffer, array.byteOffset, array.byteLength)

// Runs `body` with a clean memory. Kernels may not be nested.
export function withKernels<T>(body: (memory: Memory) => T): T {
  const kernels = load()
  kernels.reset()
  // the memory's buffer is replaced when it grows: views are made again for every copy
  const at = (address: number, length: number) =>
    new Uint8Array(kernels.memory.buffer, address, length)
  try {
    return body({
      kernels,
      put(array) {
        const address = kernels.alloc(array.byteLength)
        at(address, array.byteLength).set(bytesOf(array))
        return address
      },
      room(array) {
        const address = kernels.alloc(array.byteLength)
        at(address, array.byteLength).fill(0)
        return address
      },
      get(address, array) {
        bytesOf(array).set(at(address, array.byteLength))
        return array
      },
    })
  } finally {
    if (kernels.memory.buffer.byteLength > KEEP_BYTES) instance = null
  }
}
