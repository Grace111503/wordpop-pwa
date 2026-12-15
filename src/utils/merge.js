// 快照合并：词按 term 取并集、同名新的覆盖旧的；删除墓碑防止已删的词复活
function wordTime(w) {
  return Number(w.updatedAt) || Number(w.createdAt) || 0
}

export function mergePayload(local, remote) {
  // 1) 删除墓碑：两端取最新
  const tombs = new Map()
  for (const d of [...(local.deleted || []), ...(remote.deleted || [])]) {
    const prev = tombs.get(d.term)
    if (!prev || d.deletedAt > prev.deletedAt) tombs.set(d.term, d)
  }

  // 2) 词：按 term 并集，改过时间新的胜出
  const wordsByTerm = new Map()
  for (const w of [...(local.words || []), ...(remote.words || [])]) {
    const prev = wordsByTerm.get(w.term)
    if (!prev || wordTime(w) > wordTime(prev)) wordsByTerm.set(w.term, w)
  }

  // 3) 墓碑比词新 → 这个词已被删，不进结果
  const words = []
  for (const [term, w] of wordsByTerm) {
    const t = tombs.get(term)
    if (t && t.deletedAt > wordTime(w)) continue
    words.push(w)
  }
  const keepTerms = new Set(words.map((w) => w.term))

  // 4) 复习状态：按 term 并集，updatedAt 新的胜出（同刻取档位高的）
  const reviewsByTerm = new Map()
  for (const r of [...(local.reviews || []), ...(remote.reviews || [])]) {
    if (!r?.term || !keepTerms.has(r.term)) continue
    const prev = reviewsByTerm.get(r.term)
    if (!prev) {
      reviewsByTerm.set(r.term, r)
      continue
    }
    const rt = Number(r.updatedAt) || 0
    const pt = Number(prev.updatedAt) || 0
    if (rt > pt || (rt === pt && (r.stage || 0) > (prev.stage || 0))) {
      reviewsByTerm.set(r.term, r)
    }
  }

  // 5) 作答流水：按 uid 去重（老数据无 uid 用内容兜底）
  const seen = new Set()
  const logs = []
  for (const l of [...(local.logs || []), ...(remote.logs || [])]) {
    const key = l.uid || `${l.term}|${l.date}|${l.result}|${l.isRetest ? 1 : 0}`
    if (seen.has(key)) continue
    seen.add(key)
    logs.push(l)
  }

  return {
    app: 'wordpop',
    version: 2,
    updatedAt: Math.max(Number(local.updatedAt) || 0, Number(remote.updatedAt) || 0),
    exportedAt: new Date().toISOString(),
    words,
    reviews: [...reviewsByTerm.values()],
    logs,
    deleted: [...tombs.values()]
  }
}
