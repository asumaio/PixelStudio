/** Runs the engine in a Web Worker, or in the page when that fails. */

import { convertImage } from '../../engine/convert'
import type { ConvertRequest, ConvertResult } from '../../engine/types'
import { createResultCache } from './cache'

export interface Runner {
  (request: ConvertRequest, done: (result: ConvertResult) => void, fail?: () => void): void
  /** Resolves when the runner has nothing to do. */
  whenIdle(): Promise<void>
}

// shared by the whole app, once one worker fails there is no point in trying another
let workerUnavailable = false

// Returns run(request, done, fail). Each runner keeps only its latest job: a new call cancels the
// previous one. The worker is kept between jobs and only replaced when it is busy with an old one.
// `alone` runners convert on one core, so that several of them can work side by side.
export function createRunner({ alone = false, remember = false } = {}): Runner {
  let worker: Worker | null = null
  let busy = false
  let latestJob = 0
  let waiting: (() => void)[] = []
  const cache = remember ? createResultCache() : null

  const settle = () => {
    busy = false
    for (const resolve of waiting) resolve()
    waiting = []
  }

  const stopWorker = () => {
    worker?.terminate()
    worker = null
  }

  const run = ((request, done, fail) => {
    const id = ++latestJob
    // a conversion made a moment ago is shown again without converting it twice
    const key = cache?.keyOf(request)
    const known = key && cache.get(key)
    if (busy) stopWorker()
    busy = true
    if (known) {
      setTimeout(() => {
        if (id !== latestJob) return
        settle()
        done(known)
      })
      return
    }
    const finish = (result: ConvertResult) => {
      if (key) cache.set(key, result)
      settle()
      done(result)
    }
    // convert in the page itself
    const runHere = () => {
      workerUnavailable = true
      setTimeout(async () => {
        if (id !== latestJob) return
        try {
          const result = await convertImage(request)
          if (id === latestJob) finish(result)
        } catch (error) {
          console.error(error)
          if (id !== latestJob) return
          settle()
          fail?.()
        }
      }, 20)
    }
    if (workerUnavailable) return runHere()
    try {
      worker ??= new Worker(new URL('../../engine/worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (event) => {
        if (id === latestJob) finish(event.data)
      }
      worker.onerror = (event) => {
        event.preventDefault()
        stopWorker()
        runHere()
      }
      worker.postMessage({ request, alone })
    } catch {
      runHere()
    }
  }) as Runner

  run.whenIdle = () =>
    busy ? new Promise<void>((resolve) => waiting.push(resolve)) : Promise.resolve()

  return run
}

export const runConversion = createRunner({ remember: true })

export const runSelection = createRunner()

export const runPreview = createRunner()
