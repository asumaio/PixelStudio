/** Applying a change of dithering finish. */

import { schedule } from '../convert/convert'
import { updateThumbnails } from '../convert/thumbnails'
import { redither } from '../dither/apply'
import { ARTIST_PATTERNS } from '../dither/patterns'
import { state } from '../state'
import { syncDitherControls } from './controls'

// Artist shading is computed during conversion; the other patterns apply immediately.
export function applyFinish(reconvert?: boolean) {
  syncDitherControls()
  // a selected area is converted again, whatever changed
  if (state.imageKept) return schedule()
  redither()
  updateThumbnails()
  if (ARTIST_PATTERNS[state.settings.pattern] && (reconvert || !state.conversion?.shading))
    schedule()
}
