import type { HextechMatchSummary, HextechMatchSummaryGame } from '@shared/shards/hextech-guide'
import { isHextechGuideGameMode } from '@shared/shards/hextech-guide'
import type { Game } from '@shared/types/league-client/match-history'
import { formatError } from '@shared/utils/errors'

import type { HextechGuideMainContext } from './context'

function createEmptySummary(championId: number | null): HextechMatchSummary {
  return {
    championId,
    loading: false,
    error: null,
    games: [],
    totalGames: 0,
    winRate: null
  }
}

export class HextechMatchSummaryLoader {
  private _sequence = 0

  constructor(private readonly _context: HextechGuideMainContext) {}

  clear() {
    this._context.state.setMatchSummary(createEmptySummary(null))
  }

  async loadForChampion(championId: number) {
    const sequence = ++this._sequence
    const { leagueClient, settings, state } = this._context
    const currentSummoner = leagueClient.data.summoner.me

    if (!currentSummoner?.puuid || !leagueClient.state.isConnected) {
      state.setMatchSummary({
        ...createEmptySummary(championId),
        error: 'League Client is not connected.'
      })
      return
    }

    state.setMatchSummary({
      ...createEmptySummary(championId),
      loading: true
    })

    try {
      const count = Math.max(1, Math.min(settings.matchSummaryCount, 50))
      const { data } = await leagueClient.api.matchHistory.getMatchHistory(
        currentSummoner.puuid,
        0,
        count - 1
      )

      if (sequence !== this._sequence) {
        return
      }

      const games = data.games.games
        .map((game) => this._toSummaryGame(game, currentSummoner.puuid))
        .filter((game): game is HextechMatchSummaryGame => {
          return Boolean(
            game &&
            game.championId === championId &&
            isHextechGuideGameMode({ gameMode: game.gameMode, queueId: game.queueId })
          )
        })

      const wins = games.filter((game) => game.win).length
      state.setMatchSummary({
        championId,
        loading: false,
        error: null,
        games,
        totalGames: games.length,
        winRate: games.length ? wins / games.length : null
      })
    } catch (error) {
      if (sequence !== this._sequence) {
        return
      }

      this._context.logger.warn('Failed to load hextech match summary', error)
      state.setMatchSummary({
        ...createEmptySummary(championId),
        error: formatError(error)
      })
    }
  }

  private _toSummaryGame(game: Game, puuid: string): HextechMatchSummaryGame | null {
    const identity = game.participantIdentities.find((item) => item.player.puuid === puuid)

    if (!identity) {
      return null
    }

    const participant = game.participants.find(
      (item) => item.participantId === identity.participantId
    )

    if (!participant) {
      return null
    }

    return {
      gameId: game.gameId,
      championId: participant.championId,
      queueId: game.queueId,
      gameMode: game.gameMode,
      gameCreation: game.gameCreation,
      gameDuration: game.gameDuration,
      win: participant.stats.win,
      kills: participant.stats.kills,
      deaths: participant.stats.deaths,
      assists: participant.stats.assists,
      items: [
        participant.stats.item0,
        participant.stats.item1,
        participant.stats.item2,
        participant.stats.item3,
        participant.stats.item4,
        participant.stats.item5,
        participant.stats.item6
      ].filter((itemId) => itemId > 0)
    }
  }
}
