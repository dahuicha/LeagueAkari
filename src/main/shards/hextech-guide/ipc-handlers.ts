import type { HextechGuideMain } from '.'
import type { HextechGuideMainContext } from './context'

export class HextechGuideIpcHandlers {
  constructor(
    private readonly _context: HextechGuideMainContext,
    private readonly _hextechGuide: HextechGuideMain
  ) {}

  register() {
    const { ipc, namespace } = this._context

    ipc.onCall(namespace, 'updateContent', () => {
      return this._hextechGuide.updateContent()
    })

    ipc.onCall(namespace, 'loadGuideForChampion', (_, championId: number, force?: boolean) => {
      return this._hextechGuide.loadGuideForChampion(championId, { force })
    })

    ipc.onCall(namespace, 'loadMatchSummaryForChampion', (_, championId: number) => {
      return this._hextechGuide.loadMatchSummaryForChampion(championId)
    })
  }
}
