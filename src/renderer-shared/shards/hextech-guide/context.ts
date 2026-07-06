import type { AkariIpcRenderer } from '../ipc'
import type { PiniaMobxUtilsRenderer } from '../pinia-mobx-utils'
import type { SettingUtilsRenderer } from '../setting-utils'

export const HEXTECH_GUIDE_MAIN_NAMESPACE = 'hextech-guide-main'
export const HEXTECH_GUIDE_RENDERER_NAMESPACE = 'hextech-guide-renderer'

export interface HextechGuideRendererContext {
  ipc: AkariIpcRenderer
  piniaMobxUtils: PiniaMobxUtilsRenderer
  settingUtils: SettingUtilsRenderer
}
