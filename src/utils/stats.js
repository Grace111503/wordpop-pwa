// 记忆统计：掌握程度 / 复习正确率 / 复习计划 / 打卡（数据源：reviews + logs）
import { db } from '../db'
import { todayStr } from '../store/words'

export async function loadStats() {
  const [words, reviews, logs] = await Promise.all([
    db.words.toArray(),
    db.reviews.toArray(),
    db.logs.orderBy('date').toArray()
  ])
  return { words, reviews, logs }
}

function dayDiff(a, b) {
  // 'YYYY-MM-DD' 差（b - a），天
  return Math.round(
    (new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000
  )
}

/** 掌握程度：连续答对 N 次以上的词数 */
export function mastery(reviews) {
  return [1, 2, 3, 4, 5, 6, 7].map((n) => ({
    n,
    count: reviews.filter((r) => (r.streakCorrect || 0) >= n).length
  }))
}

/**
 * 复习正确率：不看提示第一次就答对的比例
 * 排除：重考（isRetest）、当天收入的（date === learnedAt）
 * 按「距上次复习」时间桶统计
 */
export function accuracy(words, logs) {
  const learnedAt = new Map(words.map((w) => [w.id, w.learnedAt]))
  const buckets = [
    { label: '一周内', min: 0, max: 7, total: 0, ok: 0 },
    { label: '1-4 周', min: 8, max: 28, total: 0, ok: 0 },
    { label: '1-4 个月', min: 29, max: 120, total: 0, ok: 0 },
    { label: '4 个月以上', min: 121, max: Infinity, total: 0, ok: 0 }
  ]
  const all = { total: 0, ok: 0 }

  const prevDate = new Map() // wordId → 上次作答日期
  const sorted = [...logs].sort((a, b) =>
    a.wordId === b.wordId ? (a.date < b.date ? -1 : 1) : a.wordId - b.wordId
  )

  for (const log of sorted) {
    const from = prevDate.get(log.wordId) || learnedAt.get(log.wordId) || log.date
    prevDate.set(log.wordId, log.date)

    if (log.isRetest) continue // 重考不算
    if (log.date === learnedAt.get(log.wordId)) continue // 当天收入的不算

    const gap = Math.max(0, dayDiff(from, log.date))
    const bucket = buckets.find((b) => gap >= b.min && gap <= b.max)
    bucket.total++
    all.total++
    if (log.result === 'correct') {
      bucket.ok++
      all.ok++
    }
  }
  return { buckets, all }
}

/** 复习计划：今天待复习 + 之后 6 天每天到期量 */
export function upcoming(reviews) {
  const today = todayStr()
  const days = []
  let laterTotal = 0
  for (let i = 1; i <= 6; i++) {
    const d = new Date(today + 'T00:00:00')
    d.setDate(d.getDate() + i)
    const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const count = reviews.filter((r) => r.nextDate === ds).length
    laterTotal += count
    days.push({
      label: ['日', '一', '二', '三', '四', '五', '六'][d.getDay()],
      count
    })
  }
  return {
    todayCount: reviews.filter((r) => r.nextDate <= today).length,
    laterTotal,
    days
  }
}

/** 最近 7 天打卡（当天有作答即打卡） */
export function weekStreak(logs) {
  const doneDates = new Set(logs.map((l) => l.date))
  const out = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    out.push({
      label: ['日', '一', '二', '三', '四', '五', '六'][d.getDay()],
      done: doneDates.has(ds)
    })
  }
  return out
}
