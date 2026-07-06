import type { AkariIpcMain } from '@main/shards/ipc'
import type { LeagueClientMain } from '@main/shards/league-client'
import type { AkariLogger } from '@main/shards/logger-factory'
import type { MobxUtilsMain } from '@main/shards/mobx-utils'
import type { SetterSettingService } from '@main/shards/setting-factory/setter-setting-service'

import type { HextechGuideSettings, HextechGuideState } from './state'

export const HEXTECH_GUIDE_MAIN_NAMESPACE = 'hextech-guide-main'

export const HEXTECH_GUIDE_CONTENT_CACHE_PATH = 'content-cache.json'

export interface HextechGuideMainContext {
  namespace: string
  state: HextechGuideState
  settings: HextechGuideSettings
  logger: AkariLogger
  settingService: SetterSettingService<HextechGuideSettings>
  mobxUtils: MobxUtilsMain
  ipc: AkariIpcMain
  leagueClient: LeagueClientMain
}
