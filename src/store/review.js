// 复习引擎：固定间隔表 + 看图回想 + 重考规则（对齐 WordPop 学习方法）
import { defineStore } from 'pinia'
import { db } from '../db'
import { useWordsStore, todayStr } from './words'
import { useSyncStore } from './sync'

/** 间隔表（天）：首次答对收入图鉴次日首复习，之后每次无提示答对升一档 */
export const INTERVALS = [1, 3, 7, 14, 30, 60, 120, 180]
/** 待复习超过此数时，默认只排复习 */
export const REVIEW_CAP = 35
/** 每天新词上限 */
export const NEW_CAP = 20
/** 答错/看提示后，隔几题重考 */
const RETEST_GAP = 3

function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const useReviewStore = defineStore('review', {
  state: () => ({
    mode: 'idle', // idle | running | done
    queue: [],
    idx: 0,
    flipped: false,
    startedAt: 0,
    stats: { correct: 0, wrong: 0, hinted: 0, learned: 0, durationMin: 0 },
    dueCount: 0,
    newCount: 0
  }),

  getters: {
    total: (s) => s.queue.length,
    current: (s) => s.queue[s.idx] || null,
    /** 「今天也学新词」开关：仅当天生效；待复习 >35 时默认关 */
    allowNewToday: (s) => {
      const v = localStorage.getItem(`allowNew:${todayStr()}`)
      if (v === '1') return true
      if (v === '0') return false
      return s.dueCount <= REVIEW_CAP
    }
  },

  actions: {
    setAllowNew(v) {
      localStorage.setItem(`allowNew:${todayStr()}`, v ? '1' : '0')
    },

    /** 统计今日待复习/新词数量（今日页展示用） */
    async prepare() {
      const wordsStore = useWordsStore()
      await wordsStore.load()
      const reviews = await db.reviews.toArray()
      const map = new Map(reviews.map((r) => [r.wordId, r]))
      const today = todayStr()
      let due = 0
      let fresh = 0
      for (const w of wordsStore.words) {
        const r = map.get(w.id)
        if (!r) fresh++
        else if (r.nextDate <= today) due++
      }
      this.dueCount = due
      this.newCount = fresh
    },

    /** 组队：到期复习（旧词优先，≤35）+ 新词（≤20，开关控制） */
    async start() {
      await this.prepare()
      const wordsStore = useWordsStore()
      const reviews = await db.reviews.toArray()
      const map = new Map(reviews.map((r) => [r.wordId, r]))
      const today = todayStr()

      const dueItems = wordsStore.words
        .filter((w) => {
          const r = map.get(w.id)
          return r && r.nextDate <= today
        })
        .sort((a, b) => (map.get(a.id).nextDate < map.get(b.id).nextDate ? -1 : 1))
        .slice(0, REVIEW_CAP)
        .map((w) => ({ word: w, kind: 'review', hinted: false, retests: 0 }))

      const newItems = wordsStore.words
        .filter((w) => !map.get(w.id))
        .sort((a, b) => a.createdAt - b.createdAt)
        .slice(0, NEW_CAP)
        .map((w) => ({ word: w, kind: 'new', hinted: false, retests: 0 }))

      this.queue = this.allowNewToday ? [...dueItems, ...newItems] : dueItems
      this.idx = 0
      this.flipped = false
      this.stats = { correct: 0, wrong: 0, hinted: 0, learned: 0, durationMin: 0 }
      this.startedAt = Date.now()
      this.mode = this.queue.length ? 'running' : 'done'
    },

    showAnswer() {
      this.flipped = true
    },

    showHint() {
      if (this.current) this.current.hinted = true
    },

    /**
     * 作答：grade = 'correct' | 'wrong'（看过提示的正确按「提示」处理）
     * - 无提示正确：新词收入图鉴（stage=1，次日）；旧词升一档
     * - 提示/答错：旧词次日回最短档；本轮隔 3 题重考一次
     */
    async answer(grade) {
      const item = this.current
      if (!item) return

      const today = todayStr()
      const isRetest = item.kind === 'retest'
      const outcome = grade === 'wrong' ? 'wrong' : item.hinted ? 'hinted' : 'correct'

      await db.logs.add({
        wordId: item.word.id,
        date: today,
        result: outcome,
        isRetest,
        uid: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`
      })

      const rev = await db.reviews.get(item.word.id)

      if (outcome === 'correct') {
        if (!rev) {
          // 首次答对 → 收入图鉴，第二天第一次复习
          await db.reviews.add({
            wordId: item.word.id,
            stage: 1,
            nextDate: addDays(today, 1),
            streakCorrect: 1,
            wrongCount: 0,
            updatedAt: Date.now()
          })
          this.stats.learned++
        } else if (isRetest) {
          // 重考答对：维持次日最短档（首错已回档，不再升档）
          await db.reviews.update(item.word.id, {
            stage: 1,
            nextDate: addDays(today, 1),
            streakCorrect: 0,
            updatedAt: Date.now()
          })
        } else {
          const stage = Math.min(rev.stage + 1, INTERVALS.length)
          await db.reviews.update(item.word.id, {
            stage,
            nextDate: addDays(today, INTERVALS[stage - 1]),
            streakCorrect: (rev.streakCorrect || 0) + 1,
            updatedAt: Date.now()
          })
        }
        this.stats.correct++
      } else {
        // 看提示 / 答错：次日回最短档（已在图鉴的词）
        if (rev) {
          await db.reviews.update(item.word.id, {
            stage: 1,
            nextDate: addDays(today, 1),
            streakCorrect: 0,
            wrongCount: (rev.wrongCount || 0) + 1,
            updatedAt: Date.now()
          })
        }
        if (outcome === 'hinted') this.stats.hinted++
        else this.stats.wrong++

        // 本轮隔几题重考一次（最多重考 1 次）
        if (item.retests < 1) {
          const at = Math.min(this.idx + 1 + RETEST_GAP, this.queue.length)
          this.queue.splice(at, 0, {
            ...item,
            kind: 'retest',
            hinted: false,
            retests: item.retests + 1
          })
        }
      }

      this.flipped = false
      this.idx++
      useSyncStore().markDirty()
      if (this.idx >= this.queue.length) this.finish()
    },

    finish() {
      this.stats.durationMin = Math.max(1, Math.round((Date.now() - this.startedAt) / 60000))
      this.mode = 'done'
    },

    exit() {
      this.mode = 'idle'
    }
  }
})
