/** Entry point: styles first, then each part of the interface, in this order. */
import './styles/base.css'
import './styles/fonts.css'
import './styles/theme.css'
import './styles/mobile.css'
import { initPointer } from './editor/pointer'
import { TUNING } from './engine/tuning'
import { artCanvas } from './export/download'
import { initExportMenu } from './export/menu'
import { initSettingsPanel } from './settings/panel'
import { PRESETS } from './settings/presets'
import { state } from './state'
import { initControls } from './ui/controls'
import { initMenus } from './ui/menus'
import { initToolbarIcons } from './ui/toolbar-icons'
import { initVoteInvite } from './ui/vote-invite'

initToolbarIcons()
initMenus()
initVoteInvite()
initSettingsPanel()
initPointer()
initExportMenu()
initControls()

// `?test` exposes the state to the end-to-end test
if (new URLSearchParams(location.search).has('test')) {
  Object.assign(window, { pixelStudio: { state, artCanvas, PRESETS, TUNING } })
}
