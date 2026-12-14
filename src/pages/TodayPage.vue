<template>
  <div>
    <div class="head-row">
      <div>
        <h1 class="page-title">今日</h1>
        <p class="page-sub">{{ today }}</p>
      </div>
      <button class="add-btn" @click="words.openForm()">＋ 录词</button>
    </div>

    <!-- 今日学习队列 -->
    <div class="card">
      <div class="queue-row">
        <div class="q-item">
          <span class="q-num">{{ review.dueCount }}</span>
          <span class="q-lbl">待复习</span>
        </div>
        <div class="q-item">
          <span class="q-num">{{ showNew ? review.newCount : 0 }}</span>
          <span class="q-lbl">新词</span>
        </div>
        <button
          class="start-btn"
          :disabled="!hasTask"
          @click="review.start()"
        >{{ hasTask ? '开始学习' : '暂无任务' }}</button>
      </div>

      <!-- 超 35 个：默认只复习，可当天开新词 -->
      <div v-if="review.dueCount > 35" class="limit-row">
        <div class="limit-txt">
          <strong>待复习超过 35 个</strong>
          <span>今天默认只安排复习，优先巩固旧词</span>
        </div>
        <label class="switch">
          <input type="checkbox" :checked="review.allowNewToday" @change="onToggle" />
          <i></i>
        </label>
      </div>
      <p v-else-if="review.dueCount + review.newCount === 0" class="hint">
        还没有任务。点右上「＋ 录词」存入今天学的词，明天开始安排复习。
      </p>
    </div>

    <!-- 最近收录 -->
    <div v-if="recent.length" class="card" style="margin-top: 14px">
      <p class="lbl">最近收录</p>
      <div v-for="w in recent" :key="w.id" class="row" @click="words.openForm(w)">
        <div class="thumb">
          <img v-if="w.imageBlob" :src="thumbUrl(w)" :alt="w.term" />
          <span v-else>{{ w.term.slice(0, 1) }}</span>
        </div>
        <div class="meta">
          <strong>{{ w.term }}</strong>
          <span>{{ w.meaning }}</span>
        </div>
      </div>
    </div>

    <!-- 最近 7 天打卡 -->
    <h2 class="section-title">最近 7 天</h2>
    <div class="card streak">
      <div v-for="d in streak" :key="d.label" class="day">
        <span class="day-lbl">{{ d.label }}</span>
        <span class="day-dot" :class="{ on: d.done }">{{ d.done ? '✓' : '' }}</span>
      </div>
    </div>

    <h2 class="section-title">学习方法</h2>
    <div class="card">
      <p class="hint">
        复习规则：第 2 天 → 3 → 7 → 14 → 30 → 60 → 120 → 180 天。<br />
        答对升一档，答错或看提示次日回最短档、隔几题重考一次；<br />
        看图请先回想英文，再翻卡看答案。
      </p>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useWordsStore } from '../store/words'
import { useReviewStore } from '../store/review'
import { getBlobUrl } from '../utils/image'
import { loadStats, weekStreak } from '../utils/stats'

const words = useWordsStore()
const review = useReviewStore()
const streak = ref([])

const today = new Date().toLocaleDateString('zh-CN', {
  month: 'long', day: 'numeric', weekday: 'long'
})

const recent = computed(() => words.words.slice(0, 5))
const showNew = computed(() => review.allowNewToday)
const hasTask = computed(() =>
  review.dueCount + (showNew.value ? review.newCount : 0) > 0
)

function thumbUrl(w) {
  return getBlobUrl(w.id, w.imageBlob)
}

function onToggle(e) {
  review.setAllowNew(e.target.checked)
}

onMounted(async () => {
  await review.prepare()
  const { logs } = await loadStats()
  streak.value = weekStreak(logs)
})
</script>

<style scoped>
.head-row { display: flex; align-items: flex-start; justify-content: space-between; }

.add-btn {
  border: 0;
  background: var(--accent);
  color: var(--card);
  font-size: 15px;
  font-weight: 600;
  padding: 11px 20px;
  border-radius: 999px;
  cursor: pointer;
  margin-top: 30px;
}

.queue-row { display: flex; align-items: center; gap: 22px; }

.q-item { display: flex; flex-direction: column; gap: 2px; }
.q-num { font-size: 32px; font-weight: 800; line-height: 1; }
.q-lbl { font-size: 13px; color: var(--ink-2); }

.start-btn {
  margin-left: auto;
  border: 0;
  background: var(--accent);
  color: var(--card);
  font-size: 15px;
  font-weight: 700;
  padding: 13px 22px;
  border-radius: 999px;
  cursor: pointer;
}
.start-btn:disabled {
  background: var(--pill);
  color: var(--ink-2);
  cursor: default;
}

.limit-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--pill);
}
.limit-txt { display: flex; flex-direction: column; gap: 3px; }
.limit-txt strong { font-size: 14px; }
.limit-txt span { font-size: 12px; color: var(--ink-2); }

/* iOS 风格开关 */
.switch { position: relative; margin-left: auto; flex-shrink: 0; }
.switch input { display: none; }
.switch i {
  display: block;
  width: 50px;
  height: 30px;
  border-radius: 999px;
  background: var(--pill);
  transition: background 0.2s;
  cursor: pointer;
}
.switch i::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  transition: transform 0.2s;
}
.switch input:checked + i { background: var(--accent); }
.switch input:checked + i::after { transform: translateX(20px); }

.lbl { font-size: 13px; color: var(--ink-2); margin-bottom: 10px; }

.streak { display: flex; justify-content: space-between; }
.day { display: flex; flex-direction: column; align-items: center; gap: 8px; }
.day-lbl { font-size: 12px; color: var(--ink-2); }
.day-dot {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--pill);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  color: var(--card);
}
.day-dot.on { background: var(--accent); }

.row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
  cursor: pointer;
}

.thumb {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  overflow: hidden;
  background: var(--pill);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  color: var(--ink-2);
  flex-shrink: 0;
}
.thumb img { width: 100%; height: 100%; object-fit: cover; }

.meta { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.meta strong { font-size: 16px; }
.meta span {
  font-size: 13px;
  color: var(--ink-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
