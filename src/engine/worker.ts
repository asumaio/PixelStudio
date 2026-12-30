/** Web Worker entry point: converts off the main thread. */
import { convertImage } from './convert'
import type { ConvertRequest } from './types'

self.onmessage = (event: MessageEvent<ConvertRequest>) => {
  self.postMessage(convertImage(event.data))
}
