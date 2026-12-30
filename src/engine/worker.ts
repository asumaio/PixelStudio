/** Web Worker entry point: converts off the main thread. */
import { convertImage } from './convert'
import type { ConvertRequest } from './types'

self.onmessage = async (event: MessageEvent<ConvertRequest>) => {
  try {
    self.postMessage(await convertImage(event.data))
  } catch (error) {
    // thrown again outside the promise, so that the page's worker.onerror sees it
    setTimeout(() => {
      throw error
    })
  }
}
