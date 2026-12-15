// 备份与恢复：全量数据打包（图片转 base64 内嵌），导出/恢复/Gist 同步共用
import { db } from '../db'

function blobToDataUrl(blob) {
  return new Promise((resolve) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result)
    r.readAsDataURL(blob)
  })
}

async function dataUrlToBlob(dataUrl) {
  const res = await fetch(dataUrl)
  return res.blob()
}

function download(filename, text) {
  const blob = new Blob([text], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

/** 打包全量数据：words（含图）+ reviews + logs，wordId 换成 term 便于跨设备还原 */
export async function buildPayload() {
  const [words, reviews, logs] = await Promise.all([
    db.words.toArray(),
    db.reviews.toArray(),
    db.logs.toArray()
  ])
  const termOf = new Map(words.map((w) => [w.id, w.term]))

  return {
    app: 'wordpop',
    version: 1,
    exportedAt: new Date().toISOString(),
    words: await Promise.all(
      words.map(async (w) => ({
        term: w.term,
        meaning: w.meaning,
        example: w.example || '',
        tags: w.tags || [],
        learnedAt: w.learnedAt,
        createdAt: w.createdAt,
        image: w.imageBlob ? await blobToDataUrl(w.imageBlob) : null
      }))
    ),
    reviews: reviews.map((r) => ({
      term: termOf.get(r.wordId),
      stage: r.stage,
      nextDate: r.nextDate,
      streakCorrect: r.streakCorrect || 0,
      wrongCount: r.wrongCount || 0,
      updatedAt: r.updatedAt || 0
    })),
    logs: logs.map((l) => ({
      term: termOf.get(l.wordId),
      date: l.date,
      result: l.result,
      isRetest: !!l.isRetest,
      uid: l.uid || `${l.wordId}-${l.date}-${l.result}-${l.isRetest ? 1 : 0}`
    }))
  }
}

/** 全量覆盖写入本地数据库 */
export async function applyPayload(payload) {
  // 图片转换必须在事务外完成：事务里 await fetch/FileReader 会让 Dexie
  // 事务提前提交（Transaction committed too early），导致写入失败
  const preparedWords = []
  for (const w of payload.words) {
    preparedWords.push({
      term: w.term,
      meaning: w.meaning,
      example: w.example || '',
      tags: w.tags || [],
      learnedAt: w.learnedAt,
      createdAt: w.createdAt || Date.now(),
      imageBlob: w.image ? await dataUrlToBlob(w.image) : null
    })
  }

  await db.transaction('rw', db.words, db.reviews, db.logs, async () => {
    await Promise.all([db.words.clear(), db.reviews.clear(), db.logs.clear()])

    const idByTerm = new Map()
    for (const w of preparedWords) {
      const id = await db.words.add(w)
      idByTerm.set(w.term, id)
    }

    for (const r of payload.reviews || []) {
      const wordId = idByTerm.get(r.term)
      if (wordId == null) continue
      await db.reviews.add({
        wordId,
        stage: r.stage,
        nextDate: r.nextDate,
        streakCorrect: r.streakCorrect || 0,
        wrongCount: r.wrongCount || 0,
        updatedAt: r.updatedAt || 0
      })
    }

    for (const l of payload.logs || []) {
      const wordId = idByTerm.get(l.term)
      if (wordId == null) continue
      await db.logs.add({
        wordId,
        date: l.date,
        result: l.result,
        isRetest: !!l.isRetest,
        uid: l.uid || `${l.term}-${l.date}-${l.result}-${l.isRetest ? 1 : 0}`
      })
    }
  })
  return payload.words.length
}

/** 校验并解析备份文件 */
export async function parseBackup(file) {
  const text = await file.text()
  const payload = JSON.parse(text)
  if (payload?.app !== 'wordpop' || !Array.isArray(payload.words)) {
    throw new Error('不是有效的 wordpop 备份文件')
  }
  return payload
}

/** 导出备份文件（下载到「文件」App） */
export async function exportAll() {
  const payload = await buildPayload()
  const day = new Date().toISOString().slice(0, 10)
  download(`wordpop-备份-${day}.json`, JSON.stringify(payload))
  return payload.words.length
}

/** 恢复备份文件（全量覆盖） */
export async function importAll(payload) {
  return applyPayload(payload)
}
