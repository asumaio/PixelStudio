/** The on-screen canvas and its layers. */
import { $ } from '../ui/dom'

export const selectionLayer = document.createElement('canvas')

export const artLayer = document.createElement('canvas')

export const view = $<HTMLCanvasElement>('view')

export const viewContext = view.getContext('2d')
