import { Dep, Shard } from '@shared/akari-shard'

import { AkariIpcRenderer } from '../ipc'
import { PiniaMobxUtilsRenderer } from '../pinia-mobx-utils'
import { SettingUtilsRenderer } from '../setting-utils'
import {
  HEXTECH_GUIDE_MAIN_NAMESPACE,
  HEXTECH_GUIDE_RENDERER_NAMESPACE,
  type HextechGuideRendererContext
} from './context'
import { syncHextechGuideState } from './state-sync'

@Shard(HextechGuideRenderer.id)
export class HextechGuideRenderer {
  static readonly id = HEXTECH_GUIDE_RENDERER_NAMESPACE

  private readonly _context: HextechGuideRendererContext

  constructor(
    @Dep(PiniaMobxUtilsRenderer) piniaMobxUtils: PiniaMobxUtilsRenderer,
    @Dep(SettingUtilsRenderer) settingUtils: SettingUtilsRenderer,
    @Dep(AkariIpcRenderer) ipc: AkariIpcRenderer
  ) {
    this._context = {
      ipc,
      piniaMobxUtils,
      settingUtils
    }
  }

  async onInit() {
    await syncHextechGuideState(this._context)
  }

  updateContent() {
    return this._context.ipc.call(HEXTECH_GUIDE_MAIN_NAMESPACE, 'updateContent')
  }

  loadGuideForChampion(championId: number, force = false) {
    return this._context.ipc.call(
      HEXTECH_GUIDE_MAIN_NAMESPACE,
      'loadGuideForChampion',
      championId,
      force
    )
  }

  loadMatchSummaryForChampion(championId: number) {
    return this._context.ipc.call(
      HEXTECH_GUIDE_MAIN_NAMESPACE,
      'loadMatchSummaryForChampion',
      championId
    )
  }

  setManifestUrl(url: string) {
    return this._context.settingUtils.set(HEXTECH_GUIDE_MAIN_NAMESPACE, 'manifestUrl', url)
  }

  setAutoUpdate(autoUpdate: boolean) {
    return this._context.settingUtils.set(HEXTECH_GUIDE_MAIN_NAMESPACE, 'autoUpdate', autoUpdate)
  }

  setMatchSummaryCount(count: number) {
    return this._context.settingUtils.set(HEXTECH_GUIDE_MAIN_NAMESPACE, 'matchSummaryCount', count)
  }
}
