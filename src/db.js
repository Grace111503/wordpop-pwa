// Dexie 数据层：词汇数据全部存 IndexedDB，本地优先、零后端
import Dexie from 'dexie'

export const db = new Dexie('wordpop')

// words: 词汇主表；reviews: 复习状态（P2 起用）；logs: 作答流水（P3 统计用）
db.version(1).stores({
  words: '++id, term, createdAt',
  reviews: 'wordId, nextDate',
  logs: '++id, wordId, date'
})
