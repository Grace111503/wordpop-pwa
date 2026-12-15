// 云同步：Gist 快照 + 按单词合并（并集），不再有覆盖式冲突；网络不可用时静默跳过
import { defineStore } from 'pinia'
import { buildPayload, applyPayload } from '../utils/backup'
import { mergePayload } from '../utils/merge'
import { createGist, fetchGist, updateGist } from '../utils/gist'

const K = {
  token: 'sync.token',
  gistId: 'sync.gistId',
  localUpdatedAt: 'sync.localUpdatedAt',
  lastRemote: 'sync.lastRemoteUpdatedAt',
  lastSyncAt: 'sync.lastSyncAt',
  deleted: 'sync.deleted'
}

let debounceTimer = null

/** 删除墓碑：记录删掉的词，防止同步把已删的词带回来 */
export function getTombstones() {
  try {
    return JSON.parse(localStorage.getItem(K.deleted) || '[]')
  } catch {
    return []
  }
}

export function addTombstone(term) {
  const list = getTombstones().filter((t) => t.term !== term)
  list.push({ term, deletedAt: Date.now() })
  localStorage.setItem(K.deleted, JSON.stringify(list.slice(-300)))
}

export const useSyncStore = defineStore('sync', {
  state: () => ({
    token: localStorage.getItem(K.token) || '',
    gistId: localStorage.getItem(K.gistId) || '',
    busy: false,
    lastSyncAt: Number(localStorage.getItem(K.lastSyncAt)) || 0
  }),

  getters: {
    enabled: (s) => !!(s.token && s.gistId)
  },

  actions: {
    /** 启用同步：gistId 为空则创建新 Gist，否则绑定已有 Gist（第二台设备必须填） */
    async setup(token, gistId = '') {
      if (gistId) {
        await fetchGist(token, gistId) // 验证令牌与编号有效
        this.gistId = gistId
      } else {
        const payload = await buildPayload()
        payload.deleted = getTombstones()
        payload.updatedAt = Date.now()
        this.gistId = await createGist(token, payload)
        localStorage.setItem(K.localUpdatedAt, String(payload.updatedAt))
        localStorage.setItem(K.lastRemote, String(payload.updatedAt))
      }
      this.token = token
      localStorage.setItem(K.token, token)
      localStorage.setItem(K.gistId, this.gistId)
    },

    disconnect() {
      this.token = ''
      this.gistId = ''
      localStorage.removeItem(K.token)
      localStorage.removeItem(K.gistId)
    },

    /** 数据有改动：记时间戳 + 防抖自动上传 */
    markDirty() {
      localStorage.setItem(K.localUpdatedAt, String(Date.now()))
      if (!this.enabled) return
      clearTimeout(debounceTimer)
      debounceTimer = setTimeout(() => {
        this.syncNow(true).catch(() => {})
      }, 5000)
    },

    /** 启动时静默同步（无网络/无代理不打扰） */
    async autoSync() {
      if (!this.enabled) return
      try {
        await this.syncNow(true)
      } catch {
        /* 静默 */
      }
    },

    /**
     * 同步一次：本地与云端按单词合并（并集），同名单词新的覆盖旧的。
     * 任何方向的新数据都不会丢，不再弹冲突框。
     */
    async syncNow(silent = false) {
      if (!this.enabled) throw new Error('未配置同步')
      this.busy = true
      try {
        let remote = null
        try {
          remote = await fetchGist(this.token, this.gistId)
        } catch (e) {
          if (silent) return
          throw e
        }

        const local = await buildPayload()
        local.deleted = getTombstones()
        const localUpdatedAt = Number(localStorage.getItem(K.localUpdatedAt)) || 0
        const lastRemote = Number(localStorage.getItem(K.lastRemote)) || 0
        const remoteUpdatedAt = Number(remote?.updatedAt) || 0

        const remoteChanged = !remote || remoteUpdatedAt !== lastRemote
        const localChanged = localUpdatedAt !== lastRemote

        if (remote && !remoteChanged && !localChanged) {
          // 双方都无变化
        } else if (remote && !remoteChanged) {
          // 只有本地变 → 上传
          local.updatedAt = localUpdatedAt || Date.now()
          await updateGist(this.token, this.gistId, local)
          localStorage.setItem(K.lastRemote, String(local.updatedAt))
        } else if (remote && !localChanged) {
          // 只有云端变 → 拉取
          await applyPayload(remote)
          const t = remoteUpdatedAt || Date.now()
          localStorage.setItem(K.localUpdatedAt, String(t))
          localStorage.setItem(K.lastRemote, String(t))
          await this.reloadStores()
        } else {
          // 双方都变（或全新绑定）→ 合并后写两端
          const merged = mergePayload(local, remote || { words: [], reviews: [], logs: [] })
          merged.updatedAt = Date.now()
          await applyPayload(merged)
          await updateGist(this.token, this.gistId, merged)
          localStorage.setItem(K.localUpdatedAt, String(merged.updatedAt))
          localStorage.setItem(K.lastRemote, String(merged.updatedAt))
          await this.reloadStores()
        }

        this.lastSyncAt = Date.now()
        localStorage.setItem(K.lastSyncAt, String(this.lastSyncAt))
      } finally {
        this.busy = false
      }
    },

    /** 拉取云端数据后刷新界面数据 */
    async reloadStores() {
      const { useWordsStore } = await import('./words')
      await useWordsStore().load()
    }
  }
})
