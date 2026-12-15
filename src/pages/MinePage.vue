<template>
  <div>
    <h1 class="page-title">我的</h1>
    <p class="page-sub">记忆统计与学习方法</p>

    <h2 class="section-title">
      记忆
      <span class="cnt">收入图鉴 {{ collected }} 个</span>
    </h2>

    <!-- 掌握程度 -->
    <div class="card">
      <div class="card-head">
        <strong>掌握程度</strong>
        <span class="dim">连续答对 → 词数</span>
      </div>
      <div v-for="m in masteryRows" :key="m.n" class="bar-row">
        <span class="bar-lbl">{{ m.n }} 次以上</span>
        <div class="bar-track">
          <div class="bar-fill" :style="{ width: barPct(m.count) }"></div>
        </div>
        <strong class="bar-num">{{ m.count }} 个</strong>
      </div>
    </div>

    <!-- 复习正确率 -->
    <div class="card" style="margin-top: 14px">
      <div class="card-head">
        <strong>复习正确率</strong>
        <span class="dim">最近 4 周</span>
      </div>
      <div v-for="b in accuracyRows.buckets" :key="b.label" class="acc-row">
        <span class="dim">{{ b.label }}</span>
        <strong v-if="b.total">{{ pct(b.ok, b.total) }} · {{ b.total }} 题</strong>
        <span v-else class="dim">还没有</span>
      </div>
      <div class="acc-row total">
        <strong>全部复习</strong>
        <strong v-if="accuracyRows.all.total">
          {{ pct(accuracyRows.all.ok, accuracyRows.all.total) }} · {{ accuracyRows.all.total }} 题
        </strong>
        <span v-else class="dim">还没有</span>
      </div>
      <p class="note">不看提示第一次就答对的比例；重考、当天收入的不算。</p>
    </div>

    <!-- 复习计划 -->
    <div class="card" style="margin-top: 14px">
      <div class="card-head">
        <strong>复习计划</strong>
      </div>
      <div class="plan-head">
        <div>
          <span class="dim">今天</span>
          <p class="big">{{ plan.todayCount }} 个</p>
        </div>
        <div>
          <span class="dim">之后 6 天</span>
          <p class="big">{{ plan.laterTotal }} 个</p>
        </div>
      </div>
      <div class="plan-chart">
        <div v-for="d in plan.days" :key="d.label" class="col">
          <span class="col-num">{{ d.count }}</span>
          <div class="col-bar" :style="{ height: colPct(d.count) }"></div>
          <span class="col-lbl">{{ d.label }}</span>
        </div>
      </div>
    </div>

    <h2 class="section-title">同步</h2>
    <div class="card">
      <!-- 未配置：填令牌启用 -->
      <template v-if="!sync.enabled">
        <p class="hint">
          通过 GitHub 私有 Gist 在手机/电脑间自动同步。<br />
          令牌在 github.com/settings/tokens/new 创建（经典令牌，只勾选 gist 权限）。<br />
          <strong>第一台设备</strong>：Gist 编号留空自动创建；<strong>第二台设备：必须填第一台显示的 Gist 编号</strong>（填同一个才能互通）。
        </p>
        <input
          v-model.trim="tokenInput"
          class="sync-input"
          type="password"
          placeholder="GitHub 令牌（gist 权限）"
          autocomplete="off"
        />
        <input
          v-model.trim="gistInput"
          class="sync-input"
          placeholder="已有 Gist 编号（可选，留空自动创建）"
          autocomplete="off"
        />
        <button class="data-btn wide-btn" :disabled="!tokenInput || sync.busy" @click="onSetup">
          启用同步
        </button>
      </template>

      <!-- 已配置：状态与操作 -->
      <template v-else>
        <p class="hint">
          已启用 · {{ sync.busy ? '同步中…' : `上次同步 ${lastSyncText}` }}<br />
          Gist：<span class="gist-id">{{ sync.gistId }}</span>
          <button class="copy-btn" @click="copyGistId">复制</button>
        </p>
        <div class="btn-row">
          <button class="data-btn" :disabled="sync.busy" @click="onSyncNow">立即同步</button>
          <button class="data-btn" @click="onDisconnect">断开同步</button>
        </div>
      </template>
      <p v-if="syncMsg" class="hint" style="margin-top: 10px">{{ syncMsg }}</p>
    </div>

    <h2 class="section-title">数据</h2>
    <div class="card">
      <p class="hint">备份文件存到「文件」App；换机、清理浏览器数据前先导出。</p>
      <div class="btn-row">
        <button class="data-btn" @click="onExport">导出备份</button>
        <label class="data-btn">
          恢复备份
          <input type="file" accept="application/json,.json" hidden @change="onImport" />
        </label>
      </div>
    </div>

    <h2 class="section-title">学习方法</h2>
    <div class="card">
      <p class="hint">
        复习规则：第 2 天 → 3 → 7 → 14 → 30 → 60 → 120 → 180 天。<br />
        答对升一档，答错或看提示次日回最短档、隔几题重考一次；<br />
        看图请先回想英文，再翻卡看答案。<br />
        待复习超过 35 个时，「今日」默认只安排复习，优先巩固旧词。
      </p>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { loadStats, mastery, accuracy, upcoming } from '../utils/stats'
import { exportAll, parseBackup, importAll } from '../utils/backup'
import { useSyncStore } from '../store/sync'

const sync = useSyncStore()
const tokenInput = ref('')
const gistInput = ref('')
const syncMsg = ref('')

const lastSyncText = computed(() =>
  sync.lastSyncAt
    ? new Date(sync.lastSyncAt).toLocaleString('zh-CN', {
        month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'
      })
    : '尚未同步'
)

const masteryRows = ref([])
const accuracyRows = ref({ buckets: [], all: { total: 0, ok: 0 } })
const plan = ref({ todayCount: 0, laterTotal: 0, days: [] })
const collected = computed(() => masteryRows.value[0]?.count ?? 0)

function barPct(count) {
  const max = Math.max(1, ...masteryRows.value.map((m) => m.count))
  return `${Math.round((count / max) * 100)}%`
}

function pct(ok, total) {
  return `${Math.round((ok / total) * 100)}%`
}

function colPct(count) {
  const max = Math.max(1, ...plan.value.days.map((d) => d.count))
  return `${Math.max(count ? 12 : 2, Math.round((count / max) * 100))}px`
}

onMounted(async () => {
  const { words, reviews, logs } = await loadStats()
  masteryRows.value = mastery(reviews)
  accuracyRows.value = accuracy(words, logs)
  plan.value = upcoming(reviews)
})

async function onSetup() {
  syncMsg.value = ''
  try {
    await sync.setup(tokenInput.value, gistInput.value)
    tokenInput.value = ''
    gistInput.value = ''
    syncMsg.value = '同步已启用'
  } catch (err) {
    syncMsg.value = `启用失败：${err.message}`
  }
}

async function onSyncNow() {
  syncMsg.value = ''
  try {
    await sync.syncNow()
    syncMsg.value = `同步完成（${new Date().toLocaleTimeString('zh-CN')}）`
  } catch (err) {
    syncMsg.value = `同步失败：${err.message}（网络不通时开代理重试）`
  }
}

function onDisconnect() {
  if (!confirm('断开同步？本机数据保留，云端 Gist 不删除。')) return
  sync.disconnect()
  syncMsg.value = '已断开'
}

async function copyGistId() {
  try {
    await navigator.clipboard.writeText(sync.gistId)
    syncMsg.value = 'Gist 编号已复制'
  } catch {
    syncMsg.value = `请手动复制：${sync.gistId}`
  }
}

async function onExport() {
  const n = await exportAll()
  alert(`已导出 ${n} 个词的备份文件`)
}

async function onImport(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  try {
    const payload = await parseBackup(file)
    if (!confirm(`恢复备份将覆盖当前全部数据（备份含 ${payload.words.length} 个词），确定继续？`)) return
    const n = await importAll(payload)
    alert(`已恢复 ${n} 个词`)
    const { words, reviews, logs } = await loadStats()
    masteryRows.value = mastery(reviews)
    accuracyRows.value = accuracy(words, logs)
    plan.value = upcoming(reviews)
  } catch (err) {
    alert(`恢复失败：${err.message}`)
  }
}
</script>

<style scoped>
.cnt { font-size: 14px; color: var(--ink-2); font-weight: 400; margin-left: 8px; }

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 14px;
}
.card-head strong { font-size: 16px; }
.dim { color: var(--ink-2); font-size: 13px; }

.bar-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 0;
}
.bar-lbl { width: 68px; font-size: 13px; color: var(--ink-2); flex-shrink: 0; }
.bar-track {
  flex: 1;
  height: 8px;
  border-radius: 999px;
  background: var(--pill);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--ink-2);
  min-width: 2px;
}
.bar-num { width: 52px; text-align: right; font-size: 15px; flex-shrink: 0; }

.acc-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 9px 0;
  font-size: 15px;
}
.acc-row.total {
  border-top: 1px solid var(--pill);
  margin-top: 4px;
  padding-top: 13px;
}
.note { color: var(--ink-2); font-size: 12px; line-height: 1.7; margin-top: 10px; }

.plan-head {
  display: flex;
  gap: 56px;
  margin-bottom: 18px;
}
.big { font-size: 28px; font-weight: 800; margin-top: 2px; }

.plan-chart {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 6px;
}
.col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.col-num { font-size: 12px; color: var(--ink-2); }
.col-bar {
  width: 26px;
  background: var(--accent);
  border-radius: 8px;
}
.col-lbl { font-size: 12px; color: var(--ink-2); }

.btn-row { display: flex; gap: 12px; margin-top: 14px; }

.sync-input {
  width: 100%;
  border: 0;
  background: var(--pill);
  border-radius: 14px;
  padding: 12px 14px;
  font-size: 15px;
  color: var(--ink);
  margin-top: 10px;
}
.sync-input:focus { outline: 2px solid #c9bfa8; }
.wide-btn { margin-top: 12px; }
.gist-id { user-select: all; }
.copy-btn {
  border: 0;
  background: var(--pill);
  border-radius: 8px;
  padding: 3px 10px;
  font-size: 12px;
  color: var(--ink);
  cursor: pointer;
  margin-left: 6px;
}
.data-btn {
  flex: 1;
  text-align: center;
  border: 0;
  background: var(--pill);
  color: var(--ink);
  font-size: 15px;
  font-weight: 600;
  padding: 13px;
  border-radius: 14px;
  cursor: pointer;
}
</style>
