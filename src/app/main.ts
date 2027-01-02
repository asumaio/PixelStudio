/** Entry point: styles first, then each part of the interface, in this order. */
import './styles/fonts.css'
import './styles/base.css'
import './styles/panels.css'
import './styles/phone.css'
import { TUNING } from '../engine/tuning'
import { initPointer } from './editor/pointer'
import { artCanvas } from './export/download'
import { initExportMenu } from './export/menu'
import { initPalettes } from './palette/custom'
import { initSettingsPanel } from './settings/panel'
import { PRESETS } from './settings/presets'
import { state } from './state'
import { initControls } from './ui/controls'
import { initMenus } from './ui/menus'
import { initPanels } from './ui/panels'
import { initPrefs } from './ui/prefs'
import { initToolbarIcons } from './ui/toolbar-icons'

initToolbarIcons()
initPanels()
initPrefs()
initMenus()
initSettingsPanel()
initPointer()
initExportMenu()
initPalettes()
initControls()

// `?test` exposes the state to the end-to-end test
if (new URLSearchParams(location.search).has('test')) {
  Object.assign(window, { pixelStudio: { state, artCanvas, PRESETS, TUNING } })
}
