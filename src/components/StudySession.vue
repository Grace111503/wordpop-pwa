<template>
  <div v-if="review.mode !== 'idle'" class="session">
    <!-- 学习中 -->
    <template v-if="review.mode === 'running' && item">
      <header class="bar">
        <button class="exit" @click="doExit">退出</button>
        <span class="progress">{{ review.idx + 1 }} / {{ review.total }}</span>
        <span class="kind-tag">{{ item.kind === 'new' ? '新词' : item.kind === 'retest' ? '重考' : '复习' }}</span>
      </header>

      <!-- 正面：看图/看词回想 -->
      <div v-if="!review.flipped" class="card face">
        <p class="face-label">{{ hasImage ? '看图回想英文' : '看释义回想英文' }}</p>

        <div class="pic" v-if="hasImage">
          <img :src="picUrl" :alt="item.word.term" />
        </div>
        <div class="no-pic" v-else>
          <strong>{{ item.word.meaning }}</strong>
        </div>

        <!-- 提示区 -->
        <div class="hint-box" v-if="item.hinted">
          <span v-if="hasImage">提示：{{ item.word.meaning }}</span>
          <span v-else>提示：{{ item.word.term.slice(0, 1) }}…</span>
        </div>

        <div class="actions">
          <button v-if="!item.hinted" class="btn ghost" @click="review.showHint()">看提示</button>
          <button class="btn solid" @click="review.showAnswer()">翻卡看答案</button>
        </div>
      </div>

      <!-- 背面：答案 + 自评 -->
      <div v-else class="card face">
        <div class="pic small" v-if="hasImage">
          <img :src="picUrl" :alt="item.word.term" />
        </div>
        <p class="term">
          {{ item.word.term }}
          <button class="speak" @click="speak(item.word.term)" aria-label="朗读">🔊</button>
        </p>
        <p class="meaning">{{ item.word.meaning }}</p>
        <p v-if="item.word.example" class="example">{{ item.word.example }}</p>

        <div class="actions">
          <button class="btn wrong" @click="review.answer('wrong')">答错了</button>
          <button class="btn solid" @click="review.answer('correct')">答对了</button>
        </div>
      </div>

      <p class="rule-tip">先想出英文再翻卡；不看提示答对，复习间隔才升档</p>
    </template>

    <!-- 结束 -->
    <template v-else-if="review.mode === 'done'">
      <div class="done">
        <div class="check">✓</div>
        <h2>今天的都学完了</h2>
        <p class="dur">用时 {{ review.stats.durationMin }} 分钟</p>

        <div class="card summary">
          <div class="row"><span>答对</span><strong>{{ review.stats.correct }} 个</strong></div>
          <div class="row"><span>看了提示</span><strong>{{ review.stats.hinted }} 个</strong></div>
          <div class="row"><span>答错</span><strong>{{ review.stats.wrong }} 个</strong></div>
          <div class="row"><span>收入图鉴</span><strong>{{ review.stats.learned }} 个</strong></div>
        </div>

        <button class="btn solid wide" @click="review.exit()">完成</button>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useReviewStore } from '../store/review'
import { getBlobUrl } from '../utils/image'
import { speak } from '../utils/speech'

const review = useReviewStore()

const item = computed(() => review.current)
const hasImage = computed(() => !!item.value?.word.imageBlob)
const picUrl = computed(() =>
  hasImage.value ? getBlobUrl(item.value.word.id, item.value.word.imageBlob) : ''
)

function doExit() {
  if (confirm('退出本次学习？已作答的会保存，未作答的下次继续。')) {
    review.exit()
  }
}
</script>

<style scoped>
.session {
  position: fixed;
  inset: 0;
  z-index: 40;
  background: var(--bg);
  overflow-y: auto;
  padding: 16px 18px calc(30px + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
}

.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18px;
}
.exit {
  border: 0;
  background: var(--pill);
  border-radius: 999px;
  padding: 8px 16px;
  font-size: 14px;
  color: var(--ink-2);
  cursor: pointer;
}
.progress { font-weight: 700; font-size: 15px; }
.kind-tag {
  font-size: 12px;
  color: var(--ink-2);
  background: var(--pill);
  border-radius: 999px;
  padding: 6px 12px;
}

.face {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  text-align: center;
}

.face-label { color: var(--ink-2); font-size: 15px; }

.pic {
  width: 100%;
  max-width: 340px;
  aspect-ratio: 1;
  border-radius: 24px;
  overflow: hidden;
  background: var(--pill);
}
.pic.small { max-width: 150px; aspect-ratio: 4 / 3; }
.pic img { width: 100%; height: 100%; object-fit: cover; }

.no-pic strong { font-size: 30px; line-height: 1.5; }

.hint-box {
  background: var(--pill);
  border-radius: 14px;
  padding: 10px 18px;
  color: var(--ink-2);
  font-size: 15px;
}

.term { font-size: 34px; font-weight: 800; word-break: break-all; }
.speak {
  border: 0;
  background: var(--pill);
  border-radius: 50%;
  width: 40px;
  height: 40px;
  font-size: 17px;
  cursor: pointer;
  vertical-align: middle;
  margin-left: 6px;
}
.meaning { font-size: 19px; color: var(--ink); }
.example {
  font-size: 14px;
  color: var(--ink-2);
  line-height: 1.7;
  max-width: 320px;
}

.actions {
  display: flex;
  gap: 12px;
  width: 100%;
  max-width: 340px;
  margin-top: 10px;
}

.btn {
  flex: 1;
  border: 0;
  border-radius: 16px;
  padding: 16px;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
}
.btn.solid { background: var(--accent); color: var(--card); }
.btn.ghost { background: var(--pill); color: var(--ink-2); }
.btn.wrong { background: #f3e0da; color: #b3452f; }
.btn.wide { width: 100%; max-width: 340px; margin-top: 22px; }

.rule-tip {
  margin-top: 16px;
  color: var(--ink-2);
  font-size: 12px;
  text-align: center;
}

.done {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.check {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: var(--accent);
  color: var(--card);
  font-size: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12px;
}
.done h2 { font-size: 26px; }
.dur { color: var(--ink-2); margin-bottom: 22px; }

.summary { width: 100%; max-width: 340px; }
.summary .row {
  display: flex;
  justify-content: space-between;
  padding: 10px 2px;
  font-size: 15px;
}
.summary .row span { color: var(--ink-2); }
</style>
