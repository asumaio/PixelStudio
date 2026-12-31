/** Web Worker entry point: converts off the main thread. */
import { convertImage } from './convert'
import { keepOnOneCore } from './parallel/pool'
import type { ConvertRequest } from './types'

self.onmessage = async (event: MessageEvent<{ request: ConvertRequest; alone?: boolean }>) => {
  const { request, alone } = event.data
  if (alone) keepOnOneCore()
  try {
    self.postMessage(await convertImage(request))
  } catch (error) {
    // thrown again outside the promise, so that the page's worker.onerror sees it
    setTimeout(() => {
      throw error
    })
  }
}
