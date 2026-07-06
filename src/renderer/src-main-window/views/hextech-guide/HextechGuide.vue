<template>
  <NScrollbar class="hextech-guide">
    <div class="page">
      <section class="topbar">
        <div class="current-pick">
          <ChampionIcon
            class="current-pick__icon"
            :champion-id="selectedChampionId || currentContext.championId || -1"
            round
          />
          <div class="current-pick__body">
            <div class="current-pick__eyebrow">
              <NTag size="small" :type="currentContext.isHextechMode ? 'success' : 'default'">
                {{ contextLabel }}
              </NTag>
              <NTag v-if="hgs.manifest" size="small" :bordered="false">
                {{ hgs.manifest.currentPatch }}
              </NTag>
            </div>
            <div class="current-pick__name">
              {{ selectedChampionName || '选择英雄查看攻略' }}
            </div>
          </div>
        </div>

        <div class="controls">
          <NSelect
            v-model:value="selectedChampionId"
            class="champion-select"
            filterable
            clearable
            :options="championOptions"
            :filter="filterChampionOption"
            placeholder="搜索英雄"
          />
          <NTooltip>
            <template #trigger>
              <NButton circle secondary :loading="hgs.isUpdatingContent" @click="refreshContent">
                <template #icon>
                  <NIcon><RefreshSharp /></NIcon>
                </template>
              </NButton>
            </template>
            刷新攻略数据
          </NTooltip>
        </div>
      </section>

      <section class="remote-source">
        <NInput
          v-model:value="manifestUrlDraft"
          clearable
          placeholder="攻略 manifest URL，留空使用内置样例"
          @keyup.enter="saveManifestUrl"
        />
        <NButton secondary @click="saveManifestUrl">保存</NButton>
      </section>

      <NAlert v-if="hgs.lastContentError" type="warning" :bordered="false" class="alert">
        {{ hgs.lastContentError }}
      </NAlert>

      <section class="content-grid">
        <main class="guide-pane">
          <NSpin :show="isGuideLoading">
            <template v-if="guide">
              <div class="guide-header">
                <div>
                  <div class="guide-title-row">
                    <span class="guide-title">{{ guide.championName }}</span>
                    <NTag size="small" :type="guide.source === 'generated' ? 'warning' : 'success'">
                      {{ guideSourceLabel }}
                    </NTag>
                    <NTag v-if="guide.confidence !== 'high'" size="small" type="warning">
                      {{ confidenceLabel }}
                    </NTag>
                  </div>
                  <div class="guide-subtitle">{{ guide.patch }} · {{ formattedGuideTime }}</div>
                </div>
                <NButton
                  secondary
                  size="small"
                  :disabled="!selectedChampionId"
                  @click="reloadGuide"
                >
                  重载
                </NButton>
              </div>

              <div v-if="guide.status === 'missing'" class="empty-inline">暂无人工维护攻略</div>

              <article v-for="build in orderedBuilds" :key="build.buildId" class="build-card">
                <div class="build-card__head">
                  <div class="tier" :class="`tier--${build.tier.toLowerCase()}`">
                    {{ build.tier }}
                  </div>
                  <div>
                    <h2>{{ build.title }}</h2>
                    <p>{{ build.oneLine }}</p>
                  </div>
                </div>

                <p class="summary">{{ build.summary }}</p>

                <div v-if="build.warnings.length" class="notice">
                  {{ build.warnings[0] }}
                </div>

                <div class="section">
                  <h3>关键海克斯</h3>
                  <div class="augment-grid">
                    <div
                      v-for="entry in [
                        ...build.augments.required,
                        ...build.augments.preferred,
                        ...build.augments.alternatives
                      ]"
                      :key="`${build.buildId}-augment-${entry.name}`"
                      class="augment"
                    >
                      <div class="augment__name">{{ entry.name }}</div>
                      <div v-if="entry.note" class="augment__note">{{ entry.note }}</div>
                    </div>
                  </div>
                </div>

                <div class="section">
                  <h3>核心装备</h3>
                  <div class="items">
                    <div
                      v-for="item in build.items.core"
                      :key="`${build.buildId}-core-${item.name}`"
                      class="item"
                    >
                      <LcuImage v-if="item.id" class="item__icon" :src="itemIconUri(item.id)" />
                      <div class="item__text">
                        <div>{{ item.name }}</div>
                        <span v-if="item.note">{{ item.note }}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div v-if="build.items.situational.length" class="section">
                  <h3>可选调整</h3>
                  <div class="items items--compact">
                    <div
                      v-for="item in build.items.situational"
                      :key="`${build.buildId}-situational-${item.name}`"
                      class="item"
                    >
                      <LcuImage v-if="item.id" class="item__icon" :src="itemIconUri(item.id)" />
                      <div class="item__text">
                        <div>{{ item.name }}</div>
                        <span v-if="item.note">{{ item.note }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            </template>

            <NEmpty v-else class="empty" description="选择英雄后加载攻略" />
          </NSpin>
        </main>

        <aside class="match-pane">
          <div class="match-pane__head">
            <div>
              <h2>最近海克斯战绩</h2>
              <p>{{ matchSummaryText }}</p>
            </div>
            <NButton
              size="small"
              secondary
              :disabled="!selectedChampionId"
              :loading="hgs.matchSummary.loading"
              @click="reloadMatchSummary"
            >
              刷新
            </NButton>
          </div>

          <div class="stats">
            <div>
              <span>{{ hgs.matchSummary.totalGames }}</span>
              <label>场次</label>
            </div>
            <div>
              <span>{{ winRateText }}</span>
              <label>胜率</label>
            </div>
          </div>

          <div v-if="hgs.matchSummary.error" class="empty-inline">
            {{ hgs.matchSummary.error }}
          </div>
          <div v-else-if="hgs.matchSummary.games.length === 0" class="empty-inline">
            最近记录里暂无该英雄的海克斯大乱斗样本
          </div>
          <div v-else class="match-list">
            <div v-for="game in hgs.matchSummary.games" :key="game.gameId" class="match-row">
              <div class="match-row__result" :class="{ win: game.win }">
                {{ game.win ? '胜' : '负' }}
              </div>
              <div class="match-row__main">
                <div>{{ formatKda(game) }}</div>
                <span>{{ formatGameDate(game.gameCreation) }}</span>
              </div>
              <div class="match-row__items">
                <LcuImage
                  v-for="itemId in game.items.slice(0, 4)"
                  :key="`${game.gameId}-${itemId}`"
                  class="match-row__item"
                  :src="itemIconUri(itemId)"
                />
              </div>
            </div>
          </div>
        </aside>
      </section>
    </div>
  </NScrollbar>
</template>

<script setup lang="ts">
import LcuImage from '@renderer-shared/components/LcuImage.vue'
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useInstance } from '@renderer-shared/shards'
import { HextechGuideRenderer } from '@renderer-shared/shards/hextech-guide'
import { useHextechGuideStore } from '@renderer-shared/shards/hextech-guide/store'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import type { HextechMatchSummaryGame } from '@shared/shards/hextech-guide'
import { RefreshSharp } from '@vicons/ionicons5'
import {
  NAlert,
  NButton,
  NEmpty,
  NIcon,
  NInput,
  NScrollbar,
  NSelect,
  NSpin,
  NTag,
  NTooltip
} from 'naive-ui'
import { computed, ref, watch } from 'vue'

type ChampionOption = {
  label: string
  value: number
  keywords: string
}

const guideRenderer = useInstance(HextechGuideRenderer)
const hgs = useHextechGuideStore()
const lcs = useLeagueClientStore()

const selectedChampionId = ref<number | null>(null)
const manifestUrlDraft = ref('')

const currentContext = computed(() => hgs.currentContext)

const indexedChampions = computed(() => {
  return new Map(
    (hgs.championIndex?.champions || []).map((champion) => [champion.championId, champion])
  )
})

const championOptions = computed<ChampionOption[]>(() => {
  const options = new Map<number, ChampionOption>()

  for (const champion of Object.values(lcs.gameData.champions)) {
    const indexed = indexedChampions.value.get(champion.id)
    const label = indexed
      ? `${indexed.name} · ${indexed.title}`
      : `${champion.name} · ${champion.alias}`
    const keywords = [
      champion.name,
      champion.alias,
      indexed?.name,
      indexed?.alias,
      indexed?.title,
      ...(indexed?.searchKeywords || [])
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()

    options.set(champion.id, {
      label,
      value: champion.id,
      keywords
    })
  }

  for (const champion of indexedChampions.value.values()) {
    if (options.has(champion.championId)) {
      continue
    }

    options.set(champion.championId, {
      label: `${champion.name} · ${champion.title}`,
      value: champion.championId,
      keywords: [champion.name, champion.alias, champion.title, ...champion.searchKeywords]
        .join(' ')
        .toLowerCase()
    })
  }

  return Array.from(options.values()).sort((a, b) => a.label.localeCompare(b.label, 'zh-CN'))
})

const selectedGuideState = computed(() => {
  return selectedChampionId.value ? hgs.guideLoadStates[selectedChampionId.value] : null
})

const guide = computed(() => selectedGuideState.value?.guide || null)
const isGuideLoading = computed(() => selectedGuideState.value?.status === 'loading')

const orderedBuilds = computed(() => {
  const builds = guide.value?.builds || []
  const primaryBuildId = guide.value?.primaryBuildId

  if (!primaryBuildId) {
    return builds
  }

  return [...builds].sort((a, b) => {
    if (a.buildId === primaryBuildId) return -1
    if (b.buildId === primaryBuildId) return 1
    return 0
  })
})

const selectedChampionName = computed(() => {
  if (!selectedChampionId.value) {
    return null
  }

  return (
    guide.value?.championName ||
    indexedChampions.value.get(selectedChampionId.value)?.name ||
    lcs.gameData.championName(selectedChampionId.value)
  )
})

const contextLabel = computed(() => {
  if (currentContext.value.isHextechMode && currentContext.value.phase === 'champ-select') {
    return '海克斯选人中'
  }

  if (currentContext.value.isHextechMode && currentContext.value.phase === 'matchmaking') {
    return '海克斯匹配中'
  }

  if (currentContext.value.isHextechMode) {
    return '海克斯大乱斗'
  }

  return '手动查看'
})

const guideSourceLabel = computed(() => {
  if (!guide.value) {
    return ''
  }

  if (guide.value.source === 'generated') {
    return '低置信兜底'
  }

  if (guide.value.source === 'imported') {
    return '导入'
  }

  return '人工维护'
})

const confidenceLabel = computed(() => {
  if (!guide.value) {
    return ''
  }

  const labels = {
    high: '高置信',
    medium: '中置信',
    low: '低置信'
  }

  return labels[guide.value.confidence]
})

const formattedGuideTime = computed(() => {
  if (!guide.value?.updatedAt) {
    return ''
  }

  return new Date(guide.value.updatedAt).toLocaleString()
})

const matchSummaryText = computed(() => {
  if (!selectedChampionId.value) {
    return '选择英雄后加载'
  }

  if (hgs.matchSummary.loading) {
    return '正在读取当前账号最近战绩'
  }

  return `最近 ${hgs.settings.matchSummaryCount} 场内过滤`
})

const winRateText = computed(() => {
  return hgs.matchSummary.winRate === null ? '-' : `${(hgs.matchSummary.winRate * 100).toFixed(0)}%`
})

watch(
  () => hgs.settings.manifestUrl,
  (value) => {
    manifestUrlDraft.value = value
  },
  { immediate: true }
)

watch(
  () => currentContext.value.championId,
  (championId) => {
    if (currentContext.value.isHextechMode && championId) {
      selectedChampionId.value = championId
    }
  },
  { immediate: true }
)

watch(
  () => selectedChampionId.value,
  (championId) => {
    if (!championId) {
      return
    }

    void guideRenderer.loadGuideForChampion(championId)
    void guideRenderer.loadMatchSummaryForChampion(championId)
  },
  { immediate: true }
)

const filterChampionOption = (pattern: string, option: { label?: unknown; keywords?: unknown }) => {
  const normalized = pattern.trim().toLowerCase()
  const label = typeof option.label === 'string' ? option.label.toLowerCase() : ''
  const keywords = typeof option.keywords === 'string' ? option.keywords : ''
  return label.includes(normalized) || keywords.includes(normalized)
}

const refreshContent = () => {
  void guideRenderer.updateContent()
}

const saveManifestUrl = async () => {
  await guideRenderer.setManifestUrl(manifestUrlDraft.value.trim())
  await guideRenderer.updateContent()
}

const reloadGuide = () => {
  if (!selectedChampionId.value) {
    return
  }

  void guideRenderer.loadGuideForChampion(selectedChampionId.value, true)
}

const reloadMatchSummary = () => {
  if (!selectedChampionId.value) {
    return
  }

  void guideRenderer.loadMatchSummaryForChampion(selectedChampionId.value)
}

const itemIconUri = (itemId: number) => `/lol-game-data/assets/v1/items/${itemId}.png`

const formatKda = (game: HextechMatchSummaryGame) => {
  return `${game.kills}/${game.deaths}/${game.assists}`
}

const formatGameDate = (time: number) => {
  return new Date(time).toLocaleDateString()
}
</script>

<style scoped>
@reference '@renderer-shared/assets/css/tailwind.css';

.hextech-guide {
  height: 100%;
}

.page {
  min-height: 100%;
  padding: 20px;
  color: var(--la-text-color-primary);
}

.topbar,
.remote-source,
.content-grid {
  width: min(1280px, 100%);
  margin: 0 auto;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px;
  border: 1px solid rgba(80, 130, 180, 0.22);
  border-radius: 8px;
  background: rgba(20, 36, 54, 0.08);
}

.current-pick {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 14px;
}

.current-pick__icon {
  width: 58px;
  height: 58px;
  flex: 0 0 58px;
}

.current-pick__body {
  min-width: 0;
}

.current-pick__eyebrow {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
}

.current-pick__name {
  overflow: hidden;
  font-size: 24px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.controls {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 320px;
}

.champion-select {
  width: min(360px, 42vw);
}

.remote-source {
  display: flex;
  gap: 10px;
  margin-top: 12px;
}

.alert {
  width: min(1280px, 100%);
  margin: 12px auto 0;
}

.content-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 16px;
  margin-top: 16px;
  align-items: start;
}

.guide-pane,
.match-pane {
  border: 1px solid rgba(80, 130, 180, 0.2);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.58);
}

[data-theme='dark'] .guide-pane,
[data-theme='dark'] .match-pane {
  background: rgba(10, 18, 30, 0.72);
}

.guide-pane {
  min-height: 520px;
  padding: 18px;
}

.guide-header,
.match-pane__head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}

.guide-title-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.guide-title {
  font-size: 22px;
  font-weight: 700;
}

.guide-subtitle,
.match-pane__head p,
.item__text span,
.augment__note,
.match-row__main span {
  color: var(--la-text-color-secondary);
}

.build-card {
  margin-top: 16px;
  padding: 18px;
  border-radius: 8px;
  background: rgba(34, 52, 76, 0.08);
}

[data-theme='dark'] .build-card {
  background: rgba(20, 32, 52, 0.82);
}

.build-card__head {
  display: flex;
  gap: 14px;
  align-items: flex-start;
}

.build-card h2 {
  margin: 0 0 6px;
  font-size: 18px;
}

.build-card p {
  margin: 0;
}

.tier {
  display: grid;
  place-items: center;
  min-width: 48px;
  height: 34px;
  border-radius: 6px;
  font-size: 17px;
  font-weight: 800;
  color: #fff;
}

.tier--ss,
.tier--s {
  background: #cf3ba8;
}

.tier--a {
  background: #276fce;
}

.tier--b,
.tier--c {
  background: #64748b;
}

.summary {
  margin-top: 14px !important;
  line-height: 1.7;
}

.notice {
  margin-top: 14px;
  padding: 10px 12px;
  border-left: 3px solid #2fa7df;
  border-radius: 6px;
  background: rgba(47, 167, 223, 0.12);
  color: var(--la-text-color-secondary);
}

.section {
  margin-top: 18px;
}

.section h3 {
  margin: 0 0 10px;
  font-size: 14px;
  color: var(--la-text-color-secondary);
}

.augment-grid,
.items {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.augment,
.item {
  min-height: 58px;
  padding: 10px;
  border-radius: 8px;
  background: rgba(8, 18, 34, 0.08);
}

[data-theme='dark'] .augment,
[data-theme='dark'] .item {
  background: rgba(7, 14, 28, 0.76);
}

.augment__name,
.item__text div {
  font-weight: 700;
}

.item {
  display: flex;
  gap: 10px;
  align-items: center;
}

.item__icon {
  width: 38px;
  height: 38px;
  flex: 0 0 38px;
  border-radius: 6px;
}

.items--compact {
  grid-template-columns: 1fr;
}

.match-pane {
  padding: 16px;
}

.match-pane__head h2 {
  margin: 0 0 4px;
  font-size: 16px;
}

.stats {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  margin-top: 14px;
}

.stats div {
  padding: 12px;
  border-radius: 8px;
  background: rgba(34, 52, 76, 0.08);
}

[data-theme='dark'] .stats div {
  background: rgba(20, 32, 52, 0.82);
}

.stats span {
  display: block;
  font-size: 22px;
  font-weight: 800;
}

.stats label {
  color: var(--la-text-color-secondary);
}

.match-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 14px;
}

.match-row {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
  padding: 10px;
  border-radius: 8px;
  background: rgba(8, 18, 34, 0.08);
}

[data-theme='dark'] .match-row {
  background: rgba(7, 14, 28, 0.76);
}

.match-row__result {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 6px;
  background: #be3b49;
  color: #fff;
  font-weight: 800;
}

.match-row__result.win {
  background: #198e72;
}

.match-row__items {
  display: flex;
  gap: 4px;
}

.match-row__item {
  width: 22px;
  height: 22px;
  border-radius: 4px;
}

.empty,
.empty-inline {
  padding: 40px 12px;
  color: var(--la-text-color-secondary);
  text-align: center;
}

@media (max-width: 980px) {
  .topbar {
    align-items: stretch;
    flex-direction: column;
  }

  .controls,
  .champion-select {
    width: 100%;
    min-width: 0;
  }

  .content-grid {
    grid-template-columns: 1fr;
  }

  .augment-grid,
  .items {
    grid-template-columns: 1fr;
  }
}
</style>
