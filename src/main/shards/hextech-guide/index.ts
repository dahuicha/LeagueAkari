import { IAkariShardInitDispose, Shard } from '@shared/akari-shard'
import type { HextechGuideCurrentContext } from '@shared/shards/hextech-guide'
import { isHextechGuideGameMode } from '@shared/shards/hextech-guide'
import { formatError } from '@shared/utils/errors'
import { comparer } from 'mobx'

import { AkariIpcMain } from '../ipc'
import { LeagueClientMain } from '../league-client'
import { LoggerFactoryMain } from '../logger-factory'
import { MobxUtilsMain } from '../mobx-utils'
import { SettingFactoryMain } from '../setting-factory'
import { SetterSettingService } from '../setting-factory/setter-setting-service'
import { HextechGuideContentService } from './content-service'
import { HEXTECH_GUIDE_MAIN_NAMESPACE, type HextechGuideMainContext } from './context'
import { HextechGuideIpcHandlers } from './ipc-handlers'
import { HextechMatchSummaryLoader } from './match-summary-loader'
import { HextechGuideSettings, HextechGuideState } from './state'

@Shard(HextechGuideMain.id)
export class HextechGuideMain implements IAkariShardInitDispose {
  static readonly id = HEXTECH_GUIDE_MAIN_NAMESPACE

  public readonly state = new HextechGuideState()
  public readonly settings = new HextechGuideSettings()

  private readonly _settingService: SetterSettingService<HextechGuideSettings>
  private readonly _context: HextechGuideMainContext
  private readonly _content: HextechGuideContentService
  private readonly _matchSummary: HextechMatchSummaryLoader
  private readonly _ipcHandlers: HextechGuideIpcHandlers

  constructor(
    private readonly _ipc: AkariIpcMain,
    loggerFactory: LoggerFactoryMain,
    settingFactory: SettingFactoryMain,
    private readonly _mobxUtils: MobxUtilsMain,
    private readonly _leagueClient: LeagueClientMain
  ) {
    const logger = loggerFactory.create(HextechGuideMain.id)
    this._settingService = settingFactory.register(
      HextechGuideMain.id,
      {
        manifestUrl: { default: this.settings.manifestUrl },
        autoUpdate: { default: this.settings.autoUpdate },
        matchSummaryCount: {
          default: this.settings.matchSummaryCount,
          transform: async ({ value }) => Math.max(1, Math.min(Number(value) || 20, 50))
        }
      },
      this.settings
    )

    this._context = {
      namespace: HextechGuideMain.id,
      state: this.state,
      settings: this.settings,
      logger,
      settingService: this._settingService,
      mobxUtils: this._mobxUtils,
      ipc: this._ipc,
      leagueClient: this._leagueClient
    }
    this._content = new HextechGuideContentService(this._context)
    this._matchSummary = new HextechMatchSummaryLoader(this._context)
    this._ipcHandlers = new HextechGuideIpcHandlers(this._context, this)
  }

  async onInit() {
    await this._settingService.applyToState()
    this._setupStateSync()
    this._ipcHandlers.register()
    await this._content.restoreFromCache()

    if (this.settings.autoUpdate) {
      void this.updateContent()
    }

    this._watchCurrentContext()
  }

  async updateContent() {
    await this._content.updateContent()

    const currentChampionId = this.state.currentContext.championId
    if (currentChampionId) {
      await this.loadGuideForChampion(currentChampionId, { force: true })
    }
  }

  async loadGuideForChampion(championId: number, options: { force?: boolean } = {}) {
    const current = this.state.guideLoadStates[championId]

    if (current?.status === 'loaded' && current.guide && !options.force) {
      return current.guide
    }

    this.state.setGuideLoadState(championId, {
      status: 'loading',
      championId,
      guide: current?.guide || null,
      error: null,
      loadedAt: current?.loadedAt || null
    })

    try {
      const guide = await this._content.loadGuideForChampion(championId)
      this.state.setGuideLoadState(championId, {
        status: guide.status === 'missing' ? 'missing' : 'loaded',
        championId,
        guide,
        error: null,
        loadedAt: Date.now()
      })
      return guide
    } catch (error) {
      this.state.setGuideLoadState(championId, {
        status: 'error',
        championId,
        guide: null,
        error: formatError(error),
        loadedAt: null
      })
      throw error
    }
  }

  async loadMatchSummaryForChampion(championId: number) {
    return this._matchSummary.loadForChampion(championId)
  }

  private _setupStateSync() {
    this._mobxUtils.propSync(HextechGuideMain.id, 'state', this.state, [
      'manifest',
      'championIndex',
      'isUpdatingContent',
      'lastContentSource',
      'lastContentError',
      'lastContentUpdatedAt',
      'currentContext',
      'guideLoadStates',
      'matchSummary'
    ])

    this._mobxUtils.propSync(HextechGuideMain.id, 'settings', this.settings, [
      'manifestUrl',
      'autoUpdate',
      'matchSummaryCount'
    ])
  }

  private _watchCurrentContext() {
    this._mobxUtils.reaction(
      () => this._resolveCurrentContext(),
      (context) => {
        this.state.setCurrentContext(context)

        if (context.isHextechMode && context.championId) {
          void this.loadGuideForChampion(context.championId)
          void this.loadMatchSummaryForChampion(context.championId)
        } else if (!context.championId) {
          this._matchSummary.clear()
        }
      },
      { fireImmediately: true, delay: 250, equals: comparer.structural }
    )
  }

  private _resolveCurrentContext(): HextechGuideCurrentContext {
    const data = this._leagueClient.data
    const gameflowSession = data.gameflow.session
    const gameflowPhase = data.gameflow.phase || gameflowSession?.phase || null
    const champSelect = data.champSelect
    const currentChampionId = this._normalizeChampionId(
      champSelect.currentChampion || champSelect.selfSummoner?.championId || null
    )

    if (gameflowPhase === 'ChampSelect' || champSelect.session) {
      const queueId = gameflowSession?.gameData.queue.id || champSelect.session?.queueId || null
      const gameMode =
        gameflowSession?.map.gameMode || gameflowSession?.gameData.queue.gameMode || null

      return this._createContext({
        phase: 'champ-select',
        source: 'champ-select',
        championId: currentChampionId,
        queueId,
        gameMode
      })
    }

    if (
      gameflowPhase === 'InProgress' ||
      gameflowPhase === 'GameStart' ||
      gameflowPhase === 'Reconnect'
    ) {
      const currentPuuid = data.summoner.me?.puuid
      const currentSelection = currentPuuid
        ? gameflowSession?.gameData.playerChampionSelections.find((p) => p.puuid === currentPuuid)
        : null
      const championId = this._normalizeChampionId(
        currentSelection?.championId || currentChampionId || null
      )
      const queueId = gameflowSession?.gameData.queue.id || null
      const gameMode =
        gameflowSession?.map.gameMode || gameflowSession?.gameData.queue.gameMode || null

      return this._createContext({
        phase: 'in-game',
        source: 'gameflow',
        championId,
        queueId,
        gameMode
      })
    }

    if (data.matchmaking.search?.isCurrentlyInQueue) {
      const queueId = data.matchmaking.search.queueId
      return this._createContext({
        phase: 'matchmaking',
        source: 'matchmaking',
        championId: null,
        queueId,
        gameMode: null
      })
    }

    if (data.lobby.lobby) {
      const { gameConfig } = data.lobby.lobby
      return this._createContext({
        phase: 'lobby',
        source: 'lobby',
        championId: null,
        queueId: gameConfig.queueId || null,
        gameMode: gameConfig.gameMode || null
      })
    }

    return this._createContext({
      phase: 'unavailable',
      source: 'none',
      championId: null,
      queueId: null,
      gameMode: null
    })
  }

  private _createContext(input: {
    phase: HextechGuideCurrentContext['phase']
    source: HextechGuideCurrentContext['source']
    championId: number | null
    queueId: number | null
    gameMode: string | null
  }): HextechGuideCurrentContext {
    return {
      ...input,
      isHextechMode: isHextechGuideGameMode(input),
      championName: input.championId ? this._championName(input.championId) : null
    }
  }

  private _normalizeChampionId(championId: number | null) {
    return championId && championId > 0 ? championId : null
  }

  private _championName(championId: number) {
    const champion = this.state.championIndex?.champions.find((c) => c.championId === championId)
    return champion?.name || this._leagueClient.data.gameData.championName(championId)
  }
}
