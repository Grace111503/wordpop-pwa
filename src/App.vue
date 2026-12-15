<script setup>
import { ref, computed, onMounted } from 'vue'
import { useSyncStore } from './store/sync'
import TodayPage from './pages/TodayPage.vue'
import GalleryPage from './pages/GalleryPage.vue'
import MinePage from './pages/MinePage.vue'
import SearchPage from './pages/SearchPage.vue'
import WordForm from './components/WordForm.vue'
import StudySession from './components/StudySession.vue'

const tabs = [
  { key: 'today', label: '今日', comp: TodayPage },
  { key: 'gallery', label: '图鉴', comp: GalleryPage },
  { key: 'mine', label: '我的', comp: MinePage },
  { key: 'search', label: '搜索', comp: SearchPage }
]
const current = ref('today')
const currentComp = computed(() => tabs.find(t => t.key === current.value).comp)

// 启动时静默云同步（无网络/无代理不打扰）
onMounted(() => useSyncStore().autoSync())
</script>

<template>
  <component :is="currentComp" />

  <nav class="tabbar">
    <button
      v-for="t in tabs"
      :key="t.key"
      class="tab"
      :class="{ active: current === t.key }"
      @click="current = t.key"
    >
      <!-- 今日：太阳 -->
      <svg v-if="t.key === 'today'" viewBox="0 0 24 24" class="ico">
        <circle cx="12" cy="12" r="4" fill="currentColor" />
        <g stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <line x1="12" y1="2" x2="12" y2="5" /><line x1="12" y1="19" x2="12" y2="22" />
          <line x1="2" y1="12" x2="5" y2="12" /><line x1="19" y1="12" x2="22" y2="12" />
          <line x1="4.9" y1="4.9" x2="7" y2="7" /><line x1="17" y1="17" x2="19.1" y2="19.1" />
          <line x1="4.9" y1="19.1" x2="7" y2="17" /><line x1="17" y1="7" x2="19.1" y2="4.9" />
        </g>
      </svg>
      <!-- 图鉴：书架 -->
      <svg v-else-if="t.key === 'gallery'" viewBox="0 0 24 24" class="ico">
        <rect x="3" y="4" width="5" height="16" rx="1.5" fill="currentColor" />
        <rect x="10" y="2.5" width="5" height="17.5" rx="1.5" fill="currentColor" />
        <rect x="17" y="6" width="4" height="14" rx="1.5" fill="currentColor" transform="rotate(8 19 13)" />
      </svg>
      <!-- 我的：人像 -->
      <svg v-else-if="t.key === 'mine'" viewBox="0 0 24 24" class="ico">
        <circle cx="12" cy="8" r="4" fill="currentColor" />
        <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" fill="currentColor" />
      </svg>
      <!-- 搜索：放大镜 -->
      <svg v-else viewBox="0 0 24 24" class="ico">
        <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.6" />
        <line x1="15.6" y1="15.6" x2="21" y2="21" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
      </svg>
      <span>{{ t.label }}</span>
    </button>
  </nav>

  <!-- 录词/编辑表单（全局挂载，任意页可打开） -->
  <WordForm />
  <!-- 学习流程全屏 -->
  <StudySession />
</template>

<style scoped>
.tabbar {
  position: fixed;
  left: 50%;
  transform: translateX(-50%);
  bottom: calc(14px + env(safe-area-inset-bottom));
  display: flex;
  gap: 4px;
  padding: 8px 10px;
  background: rgba(255, 253, 250, 0.92);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-radius: 999px;
  box-shadow: 0 6px 24px rgba(60, 50, 30, 0.14);
}

.tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  border: 0;
  background: transparent;
  color: var(--ink-2);
  font-size: 11px;
  padding: 8px 16px;
  border-radius: 999px;
  cursor: pointer;
}

.tab.active { background: var(--pill); color: var(--ink); font-weight: 600; }

.ico { width: 24px; height: 24px; }
</style>
