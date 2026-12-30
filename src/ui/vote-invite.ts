/** A pop-up asking for help with the community vote, shown after a while of using the studio. */
import { store } from '../storage/local-store'
import { $ } from './dom'

const DELAY = 30_000
const DAY = 86_400_000
// how long the pop-up stays away after each answer
const AFTER_LATER = 7 * DAY
const AFTER_VOTE = 30 * DAY

let scheduled = false

const snooze = (time: number) => {
  store.set('voteInvite', Date.now() + time)
  $('voteInvite').hidden = true
}

function show() {
  // wait for the person to finish with an open dialog
  if (document.querySelector('dialog[open]')) return window.setTimeout(show, DELAY)
  $('voteInvite').hidden = false
}

export function initVoteInvite() {
  $('voteNow').onclick = () => snooze(AFTER_VOTE)
  $('voteLater').onclick = () => snooze(AFTER_LATER)
}

// called once there is a converted image on screen; only the first call counts
export function scheduleVoteInvite() {
  if (scheduled || Date.now() < Number(store.get('voteInvite'))) return
  scheduled = true
  window.setTimeout(show, DELAY)
}
