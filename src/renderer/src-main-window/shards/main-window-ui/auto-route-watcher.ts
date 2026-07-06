import { useHextechGuideStore } from '@renderer-shared/shards/hextech-guide/store'
import { computed, watch } from 'vue'
import { useRouter } from 'vue-router'

export function watchAutoRouteToHextechGuide() {
  const router = useRouter()
  const store = useHextechGuideStore()

  const shouldRoute = computed(() => {
    return (
      store.currentContext.isHextechMode &&
      !!store.currentContext.championId &&
      (store.currentContext.phase === 'champ-select' || store.currentContext.phase === 'in-game')
    )
  })

  watch(
    () => shouldRoute.value,
    (value) => {
      if (value && router.currentRoute.value.name !== 'hextech-guide') {
        router.replace({ name: 'hextech-guide' })
      }
    },
    { immediate: true }
  )
}
