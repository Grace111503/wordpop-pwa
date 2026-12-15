import { defineStore } from 'pinia'
import { db } from '../db'
import { evictBlobUrl } from '../utils/image'
import { useSyncStore, addTombstone } from './sync'

/** 今天日期（本地时区），供 learnedAt 使用 */
export function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const useWordsStore = defineStore('words', {
  state: () => ({
    words: [],
    loaded: false,
    formOpen: false,
    editingId: null
  }),

  getters: {
    editingWord: (s) => s.words.find((w) => w.id === s.editingId) || null,
    /** 全部标签（去重） */
    tags: (s) => [...new Set(s.words.flatMap((w) => w.tags || []))].sort()
  },

  actions: {
    async load() {
      this.words = await db.words.orderBy('createdAt').reverse().toArray()
      this.loaded = true
    },

    /** 新增/编辑词汇：payload = { term, meaning, example, imageBlob, tags } */
    async saveWord(payload) {
      if (this.editingId) {
        await db.words.update(this.editingId, { ...payload, updatedAt: Date.now() })
      } else {
        await db.words.add({
          ...payload,
          createdAt: Date.now(),
          learnedAt: todayStr()
        })
      }
      await this.load()
      this.closeForm()
      useSyncStore().markDirty()
    },

    async remove(id) {
      const w = this.words.find((x) => x.id === id)
      evictBlobUrl(id)
      await db.words.delete(id)
      await db.reviews.delete(id)
      if (w) addTombstone(w.term) // 墓碑：同步时不再复活已删的词
      await this.load()
      useSyncStore().markDirty()
    },

    openForm(word = null) {
      this.editingId = word ? word.id : null
      this.formOpen = true
    },

    closeForm() {
      this.formOpen = false
      this.editingId = null
    }
  }
})
