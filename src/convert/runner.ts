/** Runs the engine in a Web Worker, or in the page when that fails. */

import { convertImage } from '../engine/convert'
import type { ConvertRequest, ConvertResult } from '../engine/types'

// Returns run(request, done, fail). Each runner keeps only its latest job: a new call cancels the previous one.
export function createRunner() {
  let worker: Worker | null = null
  let latestJob = 0
  let workerUnavailable = false
  return (request: ConvertRequest, done: (result: ConvertResult) => void, fail?: () => void) => {
    const id = ++latestJob
    // convert in the page itself
    const runHere = () => {
      workerUnavailable = true
      setTimeout(async () => {
        if (id !== latestJob) return
        try {
          const result = await convertImage(request)
          if (id === latestJob) done(result)
        } catch (error) {
          console.error(error)
          fail?.()
        }
      }, 20)
    }
    worker?.terminate()
    if (workerUnavailable) return runHere()
    try {
      worker = new Worker(new URL('../engine/worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (event) => done(event.data)
      worker.onerror = (event) => {
        event.preventDefault()
        worker.terminate()
        runHere()
      }
      worker.postMessage(request)
    } catch {
      runHere()
    }
  }
}

export const runConversion = createRunner()

export const runThumbnail = createRunner()

export const runSelection = createRunner()

export const runPreview = createRunner()
