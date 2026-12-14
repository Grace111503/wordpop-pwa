<template>
  <div>
    <h1 class="page-title">搜索</h1>

    <div class="search-box">
      <svg viewBox="0 0 24 24" class="ico">
        <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2" />
        <line x1="15.6" y1="15.6" x2="20" y2="20" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
      </svg>
      <input
        v-model.trim="query"
        placeholder="中文或英文"
        autocomplete="off"
        autocapitalize="none"
        autocorrect="off"
        spellcheck="false"
      />
      <button v-if="query" class="clear" @click="query = ''">✕</button>
    </div>

    <h2 class="section-title">{{ query ? `搜索结果 ${results.length} 个` : '最近收录' }}</h2>

    <div v-if="!results.length" class="card">
      <p class="hint">{{ query ? '没有匹配的单词' : '还没有单词，先去「今日」录一个吧' }}</p>
    </div>

    <div v-else class="grid">
      <div v-for="w in results" :key="w.id" class="word-card" @click="words.openForm(w)">
        <div class="thumb">
          <img v-if="w.imageBlob" :src="thumbUrl(w)" :alt="w.term" />
          <span v-else class="thumb-txt">{{ w.term.slice(0, 2) }}</span>
        </div>
        <strong class="term">{{ w.term }}</strong>
        <span v-if="query" class="meaning">{{ w.meaning }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useWordsStore } from '../store/words'
import { getBlobUrl } from '../utils/image'

const words = useWordsStore()
const query = ref('')

onMounted(() => words.load())

function thumbUrl(w) {
  return getBlobUrl(w.id, w.imageBlob)
}

/** 中/英搜索：单词、释义、例句模糊匹配 */
const results = computed(() => {
  const list = words.words
  if (!query.value) return list.slice(0, 20)
  const q = query.value.toLowerCase()
  return list.filter(
    (w) =>
      w.term.toLowerCase().includes(q) ||
      (w.meaning || '').includes(query.value) ||
      (w.example || '').toLowerCase().includes(q)
  )
})
</script>

<style scoped>
.search-box {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--pill);
  border-radius: 16px;
  padding: 13px 16px;
  margin-top: 10px;
}
.search-box .ico { width: 20px; height: 20px; color: var(--ink-2); flex-shrink: 0; }
.search-box input {
  flex: 1;
  border: 0;
  background: transparent;
  font-size: 16px;
  color: var(--ink);
  outline: none;
}
.clear {
  border: 0;
  background: transparent;
  color: var(--ink-2);
  font-size: 15px;
  cursor: pointer;
}

.grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.word-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  text-align: center;
}

.thumb {
  width: 100%;
  aspect-ratio: 1;
  border-radius: 18px;
  overflow: hidden;
  background: var(--card);
  display: flex;
  align-items: center;
  justify-content: center;
}
.thumb img { width: 100%; height: 100%; object-fit: cover; }
.thumb-txt { font-size: 22px; font-weight: 800; color: var(--ink-2); }

.term { font-size: 13px; word-break: break-all; }
.meaning {
  font-size: 11px;
  color: var(--ink-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}
</style>
