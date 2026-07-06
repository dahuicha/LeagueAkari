import type {
  HextechGuideChampionIndexV1,
  HextechGuideManifestV1
} from '@shared/schemas/hextech-guide'
import type {
  HextechGuideCurrentContext,
  HextechGuideLoadState,
  HextechMatchSummary
} from '@shared/shards/hextech-guide'
import { defineStore } from 'pinia'
import { shallowReactive, shallowRef } from 'vue'

export const useHextechGuideStore = defineStore('shard:hextech-guide-renderer', () => {
  const manifest = shallowRef<HextechGuideManifestV1 | null>(null)
  const championIndex = shallowRef<HextechGuideChampionIndexV1 | null>(null)
  const isUpdatingContent = shallowRef(false)
  const lastContentSource = shallowRef<'remote' | 'builtin' | 'cache' | null>(null)
  const lastContentError = shallowRef<string | null>(null)
  const lastContentUpdatedAt = shallowRef<number | null>(null)

  const currentContext = shallowRef<HextechGuideCurrentContext>({
    phase: 'unavailable',
    isHextechMode: false,
    championId: null,
    championName: null,
    queueId: null,
    gameMode: null,
    source: 'none'
  })

  const guideLoadStates = shallowRef<Record<number, HextechGuideLoadState>>({})
  const matchSummary = shallowRef<HextechMatchSummary>({
    championId: null,
    loading: false,
    error: null,
    games: [],
    totalGames: 0,
    winRate: null
  })

  const settings = shallowReactive({
    manifestUrl: '',
    autoUpdate: true,
    matchSummaryCount: 20
  })

  return {
    manifest,
    championIndex,
    isUpdatingContent,
    lastContentSource,
    lastContentError,
    lastContentUpdatedAt,
    currentContext,
    guideLoadStates,
    matchSummary,
    settings
  }
})
