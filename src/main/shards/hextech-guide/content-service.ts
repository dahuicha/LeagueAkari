import {
  type HextechGuideChampionIndexV1,
  HextechGuideChampionIndexV1Schema,
  type HextechGuideManifestV1,
  HextechGuideManifestV1Schema,
  type HextechGuideV1,
  HextechGuideV1Schema
} from '@shared/schemas/hextech-guide'
import type {
  HextechGuideChampionIndexItem,
  HextechGuideContentSnapshot
} from '@shared/shards/hextech-guide'
import { formatError } from '@shared/utils/errors'
import path from 'node:path'

import { HEXTECH_GUIDE_CONTENT_CACHE_PATH, type HextechGuideMainContext } from './context'
import { type HextechGuideFileIntegrity, HextechGuideRepository } from './repository'

interface HextechGuideContentCache extends HextechGuideContentSnapshot {
  manifestBase: string
  cachedAt: number
}

function dirnameForLocation(location: string) {
  if (location.startsWith('https://') || location.startsWith('http://')) {
    return new URL('.', location).toString()
  }

  return path.dirname(location)
}

function guideIntegrityForChampion(
  champion: HextechGuideChampionIndexItem | undefined
): HextechGuideFileIntegrity | undefined {
  if (!champion?.guideChecksum && !champion?.guideEtag) {
    return undefined
  }

  return {
    checksum: champion.guideChecksum,
    etag: champion.guideEtag
  }
}

export class HextechGuideContentService {
  private _manifestBase: string | null = null

  constructor(
    private readonly _context: HextechGuideMainContext,
    private readonly _repository = new HextechGuideRepository()
  ) {}

  async restoreFromCache() {
    const { logger, settingService, state } = this._context

    if (!(await settingService.jsonConfigFileExists(HEXTECH_GUIDE_CONTENT_CACHE_PATH))) {
      return
    }

    try {
      const cache = await settingService.readFromJsonConfigFile<HextechGuideContentCache>(
        HEXTECH_GUIDE_CONTENT_CACHE_PATH
      )
      const snapshot = this._parseSnapshot(cache)
      this._manifestBase = cache.manifestBase
      state.setContent(snapshot, 'cache')
    } catch (error) {
      logger.warn('Failed to restore hextech guide cache', error)
    }
  }

  async updateContent() {
    const { logger, settingService, state } = this._context

    if (state.isUpdatingContent) {
      return
    }

    state.setUpdatingContent(true)

    try {
      const { snapshot, source, manifestBase } = await this._loadConfiguredContent()
      this._manifestBase = manifestBase
      state.setContent(snapshot, source)

      await settingService.writeToJsonConfigFile(HEXTECH_GUIDE_CONTENT_CACHE_PATH, {
        ...snapshot,
        manifestBase,
        cachedAt: Date.now()
      } satisfies HextechGuideContentCache)
    } catch (error) {
      logger.warn('Failed to update hextech guide content', error)
      state.setLastContentError(formatError(error))

      if (!state.manifest || !state.championIndex) {
        try {
          const { snapshot, manifestBase } = await this._loadBuiltinContent()
          this._manifestBase = manifestBase
          state.setContent(snapshot, 'builtin')
        } catch (fallbackError) {
          logger.warn('Failed to load builtin hextech guide content', fallbackError)
        }
      }
    } finally {
      state.setUpdatingContent(false)
    }
  }

  async loadGuideForChampion(championId: number): Promise<HextechGuideV1> {
    const { state } = this._context

    if (!state.manifest || !state.championIndex || !this._manifestBase) {
      await this.updateContent()
    }

    const champion = this.findChampion(championId)

    if (!state.manifest || !this._manifestBase) {
      return this.createGeneratedFallbackGuide(championId, champion)
    }

    const currentPatch =
      state.manifest.patches.find((patch) => patch.status === 'current') ||
      state.manifest.patches[0]

    if (!currentPatch) {
      return this.createGeneratedFallbackGuide(championId, champion)
    }

    const guideReference =
      champion?.guideUrl ||
      `${currentPatch.guideBasePath.replace(/\/$/, '')}/${championId.toString()}.json`
    const guideLocation = this._repository.resolveReference(guideReference, this._manifestBase)

    try {
      const rawGuide = await this._repository.readJson<unknown>(
        guideLocation,
        guideIntegrityForChampion(champion)
      )
      const result = HextechGuideV1Schema.safeParse(rawGuide)

      if (!result.success) {
        throw result.error
      }

      return result.data
    } catch (error) {
      this._context.logger.warn('Failed to load hextech guide detail, using fallback', {
        championId,
        error: formatError(error)
      })
      return this.createGeneratedFallbackGuide(championId, champion)
    }
  }

  findChampion(championId: number) {
    return this._context.state.championIndex?.champions.find((c) => c.championId === championId)
  }

  createGeneratedFallbackGuide(
    championId: number,
    champion: HextechGuideChampionIndexItem | undefined
  ): HextechGuideV1 {
    const lcuChampion = this._context.leagueClient.data.gameData.champions[championId]
    const championName = champion?.name || lcuChampion?.name || championId.toString()
    const championAlias = champion?.alias || lcuChampion?.alias || championId.toString()
    const patch = this._context.state.manifest?.currentPatch || 'local'

    return {
      schemaVersion: 1,
      guideId: `${championAlias.toLowerCase()}-hextech-generated-fallback`,
      championId,
      championAlias,
      championName,
      mode: 'hex-aram',
      patch,
      updatedAt: new Date().toISOString(),
      status: 'draft',
      source: 'generated',
      confidence: 'low',
      etag: `generated:${championId}`,
      primaryBuildId: 'generated-baseline',
      builds: [
        {
          buildId: 'generated-baseline',
          tier: 'C',
          title: '待人工维护的通用思路',
          summary: '暂无人工确认的海克斯大乱斗攻略，以下只作为低置信兜底参考。',
          oneLine: '优先选择能放大英雄核心技能、持续输出或保命窗口的海克斯。',
          playstyle: ['先确认英雄核心伤害来源', '根据敌方爆发决定防装提前量'],
          warnings: ['该卡片不是版本强势结论，需要后台人工维护后再作为正式推荐。'],
          tags: ['generated', 'fallback'],
          augments: {
            required: [],
            preferred: [{ name: '强化核心技能或持续输出的海克斯' }],
            alternatives: [{ name: '补足生存、移速或续航的海克斯' }],
            traps: [{ name: '只提供数值但不契合英雄输出节奏的选择' }]
          },
          items: {
            core: [{ name: '按英雄常规核心装起手', note: '后台未维护前只展示方向' }],
            situational: [{ name: '对爆发阵容提前补防御或净化类装备' }]
          },
          matchupTips: {}
        }
      ]
    }
  }

  private async _loadConfiguredContent() {
    const manifestUrl = this._context.settings.manifestUrl.trim()

    if (!manifestUrl) {
      const builtin = await this._loadBuiltinContent()
      return { ...builtin, source: 'builtin' as const }
    }

    const manifestBase = dirnameForLocation(manifestUrl)
    const snapshot = await this._loadSnapshotFromManifestLocation(manifestUrl, manifestBase)
    return { snapshot, manifestBase, source: 'remote' as const }
  }

  private async _loadBuiltinContent() {
    const manifestLocation = path.join(this._repository.getBuiltinRoot(), 'manifest.json')
    const manifestBase = dirnameForLocation(manifestLocation)
    const snapshot = await this._loadSnapshotFromManifestLocation(manifestLocation, manifestBase)
    return { snapshot, manifestBase }
  }

  private async _loadSnapshotFromManifestLocation(
    manifestLocation: string,
    manifestBase: string
  ): Promise<HextechGuideContentSnapshot> {
    const rawManifest = await this._repository.readJson<unknown>(manifestLocation)
    const manifest = this._parseManifest(rawManifest)
    const championIndexLocation = this._repository.resolveReference(
      manifest.champions.url,
      manifestBase
    )
    const rawChampionIndex = await this._repository.readJson<unknown>(
      championIndexLocation,
      manifest.champions
    )
    const championIndex = this._parseChampionIndex(rawChampionIndex)
    return { manifest, championIndex }
  }

  private _parseSnapshot(cache: HextechGuideContentSnapshot) {
    return {
      manifest: cache.manifest ? this._parseManifest(cache.manifest) : null,
      championIndex: cache.championIndex ? this._parseChampionIndex(cache.championIndex) : null
    }
  }

  private _parseManifest(data: unknown): HextechGuideManifestV1 {
    const result = HextechGuideManifestV1Schema.safeParse(data)
    if (!result.success) {
      throw result.error
    }

    return result.data
  }

  private _parseChampionIndex(data: unknown): HextechGuideChampionIndexV1 {
    const result = HextechGuideChampionIndexV1Schema.safeParse(data)
    if (!result.success) {
      throw result.error
    }

    return result.data
  }
}
