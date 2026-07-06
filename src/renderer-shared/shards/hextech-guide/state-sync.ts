import { HEXTECH_GUIDE_MAIN_NAMESPACE, type HextechGuideRendererContext } from './context'
import { useHextechGuideStore } from './store'

export async function syncHextechGuideState(context: HextechGuideRendererContext) {
  const store = useHextechGuideStore()

  await context.piniaMobxUtils.sync(HEXTECH_GUIDE_MAIN_NAMESPACE, 'state', store)
  await context.piniaMobxUtils.sync(HEXTECH_GUIDE_MAIN_NAMESPACE, 'settings', store.settings)
}
