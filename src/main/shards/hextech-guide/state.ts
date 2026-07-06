import type {
  HextechGuideChampionIndexV1,
  HextechGuideManifestV1
} from '@shared/schemas/hextech-guide'
import type {
  HextechGuideContentSnapshot,
  HextechGuideCurrentContext,
  HextechGuideLoadState,
  HextechMatchSummary
} from '@shared/shards/hextech-guide'
import { makeAutoObservable, observable } from 'mobx'

export class HextechGuideSettings {
  manifestUrl = ''
  autoUpdate = true
  matchSummaryCount = 20

  constructor() {
    makeAutoObservable(this)
  }
}

export class HextechGuideState {
  manifest: HextechGuideManifestV1 | null = null
  championIndex: HextechGuideChampionIndexV1 | null = null
  isUpdatingContent = false
  lastContentSource: 'remote' | 'builtin' | 'cache' | null = null
  lastContentError: string | null = null
  lastContentUpdatedAt: number | null = null

  currentContext: HextechGuideCurrentContext = {
    phase: 'unavailable',
    isHextechMode: false,
    championId: null,
    championName: null,
    queueId: null,
    gameMode: null,
    source: 'none'
  }

  guideLoadStates: Record<number, HextechGuideLoadState> = {}

  matchSummary: HextechMatchSummary = {
    championId: null,
    loading: false,
    error: null,
    games: [],
    totalGames: 0,
    winRate: null
  }

  constructor() {
    makeAutoObservable(this, {
      manifest: observable.ref,
      championIndex: observable.ref,
      currentContext: observable.ref,
      guideLoadStates: observable.shallow,
      matchSummary: observable.ref
    })
  }

  setContent(snapshot: HextechGuideContentSnapshot, source: 'remote' | 'builtin' | 'cache') {
    this.manifest = snapshot.manifest
    this.championIndex = snapshot.championIndex
    this.lastContentSource = source
    this.lastContentError = null
    this.lastContentUpdatedAt = Date.now()
  }

  setUpdatingContent(value: boolean) {
    this.isUpdatingContent = value
  }

  setLastContentError(error: string | null) {
    this.lastContentError = error
  }

  setCurrentContext(context: HextechGuideCurrentContext) {
    this.currentContext = context
  }

  setGuideLoadState(championId: number, state: HextechGuideLoadState) {
    this.guideLoadStates = {
      ...this.guideLoadStates,
      [championId]: state
    }
  }

  setMatchSummary(summary: HextechMatchSummary) {
    this.matchSummary = summary
  }
}
