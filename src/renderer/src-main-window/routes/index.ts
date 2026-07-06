import { createRouter, createWebHashHistory } from 'vue-router'

import HextechGuide from '@main-window/views/hextech-guide/HextechGuide.vue'
import PlayerTabs from '@main-window/views/player-tabs/PlayerTabs.vue'
import Test from '@main-window/views/test/Test.vue'

// console.log(import.meta.env.BASE_URL)
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      name: 'root',
      redirect: { name: 'hextech-guide' }
    },
    {
      name: 'hextech-guide',
      path: '/hextech-guide',
      component: HextechGuide
    },
    {
      name: 'player-tabs',
      path: '/player-tabs/:sgpServerId?/:puuid?',
      component: PlayerTabs
    },
    {
      name: 'test',
      path: '/test/:section?',
      component: Test
    }
  ]
})

export { router }
