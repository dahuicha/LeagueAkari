import type {
  HextechGuideChampionIndexV1,
  HextechGuideManifestV1,
  HextechGuideV1
} from '@shared/schemas/hextech-guide'

export const HEXTECH_GUIDE_GAME_MODE = 'KIWI'
export const HEXTECH_GUIDE_QUEUE_ID = 2400

export function isHextechGuideGameMode(input: {
  gameMode?: string | null
  queueId?: number | null
}) {
  return input.gameMode === HEXTECH_GUIDE_GAME_MODE || input.queueId === HEXTECH_GUIDE_QUEUE_ID
}

export type HextechGuideChampionIndexItem = HextechGuideChampionIndexV1['champions'][number]

export type HextechGuideContextPhase =
  'unavailable' | 'lobby' | 'matchmaking' | 'champ-select' | 'in-game'

export interface HextechGuideCurrentContext {
  phase: HextechGuideContextPhase
  isHextechMode: boolean
  championId: number | null
  championName: string | null
  queueId: number | null
  gameMode: string | null
  source: 'none' | 'lobby' | 'matchmaking' | 'champ-select' | 'gameflow'
}

export type HextechGuideLoadStatus = 'idle' | 'loading' | 'loaded' | 'missing' | 'error'

export interface HextechGuideLoadState {
  status: HextechGuideLoadStatus
  championId: number
  guide: HextechGuideV1 | null
  error: string | null
  loadedAt: number | null
}

export interface HextechMatchSummaryGame {
  gameId: number
  championId: number
  queueId: number
  gameMode: string
  gameCreation: number
  gameDuration: number
  win: boolean
  kills: number
  deaths: number
  assists: number
  items: number[]
}

export interface HextechMatchSummary {
  championId: number | null
  loading: boolean
  error: string | null
  games: HextechMatchSummaryGame[]
  totalGames: number
  winRate: number | null
}

export interface HextechGuideContentSnapshot {
  manifest: HextechGuideManifestV1 | null
  championIndex: HextechGuideChampionIndexV1 | null
}
