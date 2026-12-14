<template>
  <div>
    <div class="head-row">
      <h1 class="page-title">图鉴</h1>
      <button class="add-btn" @click="store.openForm()">＋ 录词</button>
    </div>
    <p class="page-sub">按标签收集你学过的词 · 共 {{ store.words.length }} 个</p>

    <!-- 标签筛选 -->
    <div class="chips">
      <button class="chip" :class="{ on: active === '' }" @click="active = ''">全部</button>
      <button
        v-for="t in store.tags"
        :key="t"
        class="chip"
        :class="{ on: active === t }"
        @click="active = t"
      >{{ t }} · {{ countOf(t) }}</button>
    </div>

    <!-- 空态 -->
    <div v-if="!store.words.length" class="card">
      <p class="hint">还没有单词。点右上「＋ 录词」，把今天学到的词连同配图存进来。</p>
    </div>

    <!-- 分组卡片墙 -->
    <template v-for="group in groups" :key="group.tag">
      <h2 class="section-title" v-if="active === '' && store.tags.length">
        {{ group.tag }} <span class="cnt">{{ group.items.length }} 个</span>
      </h2>
      <div class="grid">
        <div v-for="w in group.items" :key="w.id" class="word-card" @click="store.openForm(w)">
          <div class="thumb">
            <img v-if="w.imageBlob" :src="thumbUrl(w)" :alt="w.term" />
            <span v-else class="thumb-txt">{{ w.term.slice(0, 2) }}</span>
          </div>
          <strong class="term">{{ w.term }}</strong>
          <span class="meaning">{{ w.meaning }}</span>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, ref, onMounted } from 'vue'
import { useWordsStore } from '../store/words'
import { getBlobUrl } from '../utils/image'

const store = useWordsStore()
const active = ref('')

onMounted(() => store.load())

function thumbUrl(w) {
  return getBlobUrl(w.id, w.imageBlob)
}

function countOf(tag) {
  return store.words.filter((w) => (w.tags || []).includes(tag)).length
}

/** 按标签分组；无标签的归入「未分组」 */
const groups = computed(() => {
  const list = active.value
    ? store.words.filter((w) => (w.tags || []).includes(active.value))
    : store.words

  if (active.value) return [{ tag: active.value, items: list }]

  const map = new Map()
  for (const w of list) {
    const tag = (w.tags && w.tags[0]) || '未分组'
    if (!map.has(tag)) map.set(tag, [])
    map.get(tag).push(w)
  }
  return [...map.entries()].map(([tag, items]) => ({ tag, items }))
})
</script>

<style scoped>
.head-row { display: flex; align-items: center; justify-content: space-between; }

.add-btn {
  border: 0;
  background: var(--accent);
  color: var(--card);
  font-size: 15px;
  font-weight: 600;
  padding: 11px 20px;
  border-radius: 999px;
  cursor: pointer;
}

.chips {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 6px;
  margin-bottom: 6px;
  -webkit-overflow-scrolling: touch;
}
.chips::-webkit-scrollbar { display: none; }

.chip {
  flex-shrink: 0;
  border: 0;
  background: var(--pill);
  color: var(--ink-2);
  border-radius: 999px;
  padding: 8px 15px;
  font-size: 14px;
  cursor: pointer;
}
.chip.on { background: var(--accent); color: var(--card); font-weight: 600; }

.cnt { font-size: 14px; color: var(--ink-2); font-weight: 400; }

.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  margin-bottom: 8px;
}

.word-card {
  background: var(--card);
  border-radius: 20px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(60, 50, 30, 0.05);
}

.thumb {
  width: 100%;
  aspect-ratio: 4 / 3;
  border-radius: 14px;
  overflow: hidden;
  background: var(--pill);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 6px;
}
.thumb img { width: 100%; height: 100%; object-fit: cover; }
.thumb-txt { font-size: 26px; font-weight: 800; color: var(--ink-2); }

.term { font-size: 16px; word-break: break-all; }
.meaning {
  font-size: 13px;
  color: var(--ink-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
