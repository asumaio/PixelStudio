/** Spreads the slow per-pixel filters over the processor cores, one band of the image each.
 * The result is exactly the same as filtering the whole image at once. */

import { channelsOf, cutBand, type FilterResult, type FilterTask, runFilter } from './filters'

// below this many result values, starting workers costs more than it saves
const MIN_VALUES = 1_500_000
const MAX_WORKERS = 8

interface Pending {
  resolve: (result: FilterResult) => void
  reject: () => void
}

let workers: Worker[] | null = null
let unavailable = false
let nextId = 0
const pending = new Map<number, Pending>()

// for a worker that has others working beside it: no band workers of its own
export function keepOnOneCore() {
  unavailable = true
}

// one worker per core, leaving one free for the page
function workerCount() {
  if (unavailable || typeof Worker === 'undefined') return 0
  return Math.min(MAX_WORKERS, (globalThis.navigator?.hardwareConcurrency ?? 1) - 1)
}

function startWorkers(count: number) {
  return Array.from({ length: count }, () => {
    const worker = new Worker(new URL('./band-worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event) => {
      pending.get(event.data.id)?.resolve(event.data.result)
      pending.delete(event.data.id)
    }
    worker.onerror = (event) => {
      event.preventDefault()
      unavailable = true
      for (const job of pending.values()) job.reject()
      pending.clear()
    }
    return worker
  })
}

function send(worker: Worker, task: FilterTask) {
  return new Promise<FilterResult>((resolve, reject) => {
    const id = nextId++
    pending.set(id, { resolve, reject })
    const transfer = [task.data.buffer]
    if (task.filter === 'smooth') transfer.push(task.opaque.buffer)
    worker.postMessage({ id, task }, transfer as ArrayBuffer[])
  })
}

async function runInBands(task: FilterTask, count: number) {
  workers ??= startWorkers(count)
  const rowsPerBand = Math.ceil(task.height / workers.length)
  const rowLength = task.width * channelsOf(task)
  const Result = (task.filter === 'smooth' ? Float32Array : Uint8ClampedArray) as any
  const result: FilterResult = new Result(task.height * rowLength)
  const jobs = []
  for (let from = 0; from < task.height; from += rowsPerBand) {
    const to = Math.min(task.height, from + rowsPerBand)
    const { band, skip } = cutBand(task, from, to)
    const job = send(workers[jobs.length], band).then((output) => {
      const rows = output.subarray(skip * rowLength, (skip + to - from) * rowLength)
      result.set(rows, from * rowLength)
    })
    jobs.push(job)
  }
  await Promise.all(jobs)
  return result
}

// Runs a filter, on several cores when the image is large enough to be worth it.
export async function filterImage<T extends FilterResult>(task: FilterTask): Promise<T> {
  const count = workerCount()
  if (count > 1 && task.width * task.height * channelsOf(task) >= MIN_VALUES) {
    try {
      return (await runInBands(task, count)) as T
    } catch {
      // no workers here: do it on this thread
      unavailable = true
    }
  }
  return runFilter(task) as T
}
