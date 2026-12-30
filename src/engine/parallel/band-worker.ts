/** Web Worker that runs a filter on one band of an image. */

import { type FilterTask, runFilter } from './filters'

self.onmessage = (event: MessageEvent<{ id: number; task: FilterTask }>) => {
  const { id, task } = event.data
  const result = runFilter(task)
  self.postMessage({ id, result }, { transfer: [result.buffer] })
}
