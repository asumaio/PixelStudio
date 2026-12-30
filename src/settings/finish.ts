/** Applying a change of dithering finish. */

import { schedule } from '../convert/convert'
import { updateThumbnails } from '../convert/thumbnails'
import { redither } from '../dither/apply'
import { ARTIST_PATTERNS } from '../dither/patterns'
import { state } from '../state'
import { syncDitherControls } from './controls'
import { rememberFinish } from './style-cards'

// Artist shading is computed during conversion; the other patterns apply immediately.
export function applyFinish(reconvert?: boolean) {
  rememberFinish()
  syncDitherControls()
  redither()
  updateThumbnails()
  if (ARTIST_PATTERNS[state.settings.pattern] && (reconvert || !state.conversion?.shading))
    schedule()
}
