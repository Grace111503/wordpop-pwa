// 云同步：Gist 全量快照 + 时间戳后写覆盖；网络不可用时静默跳过
import { defineStore } from 'pinia'
import { buildPayload, applyPayload } from '../utils/backup'
import { createGist, fetchGist, updateGist } from '../utils/gist'

const K = {
  token: 'sync.token',
  gistId: 'sync.gistId',
  localUpdatedAt: 'sync.localUpdatedAt',
  lastRemote: 'sync.lastRemoteUpdatedAt',
  lastSyncAt: 'sync.lastSyncAt'
}

let debounceTimer = null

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
    /** 启用同步：gistId 为空则创建新 Gist，否则绑定已有 Gist */
    async setup(token, gistId = '') {
      if (gistId) {
        await fetchGist(token, gistId) // 验证令牌与编号有效
        this.gistId = gistId
      } else {
        const payload = await buildPayload()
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
     * 同步一次。silent=true 时网络失败不抛错
     * 规则：云端与本地只有单方改动 → 直接同步；双方都改 → 弹窗选择保留哪边
     */
    async syncNow(silent = false) {
      if (!this.enabled) throw new Error('未配置同步')
      this.busy = true
      try {
        const localUpdatedAt = Number(localStorage.getItem(K.localUpdatedAt)) || 0
        const lastRemote = Number(localStorage.getItem(K.lastRemote)) || 0

        let remote = null
        try {
          remote = await fetchGist(this.token, this.gistId)
        } catch (e) {
          if (silent) return
          throw e
        }

        const payload = await buildPayload()

        if (!remote) {
          // 云端空 → 上传本地
          payload.updatedAt = localUpdatedAt
          await updateGist(this.token, this.gistId, payload)
          localStorage.setItem(K.lastRemote, String(localUpdatedAt))
        } else {
          const remoteUpdatedAt = Number(remote.updatedAt) || 0
          const localChanged = localUpdatedAt > lastRemote
          const remoteChanged = remoteUpdatedAt > lastRemote

          if (remoteChanged && localChanged) {
            // 冲突：双方都有新改动
            const useRemote = confirm(
              '云端和本地都有新改动。\n确定 = 用云端覆盖本地（本机未同步的改动丢失）\n取消 = 用本地覆盖云端'
            )
            if (useRemote) {
              await applyPayload(remote)
              localStorage.setItem(K.localUpdatedAt, String(remoteUpdatedAt))
              localStorage.setItem(K.lastRemote, String(remoteUpdatedAt))
              await this.reloadStores()
            } else {
              payload.updatedAt = localUpdatedAt
              await updateGist(this.token, this.gistId, payload)
              localStorage.setItem(K.lastRemote, String(localUpdatedAt))
            }
          } else if (remoteChanged) {
            // 只有云端变了 → 拉取
            await applyPayload(remote)
            localStorage.setItem(K.localUpdatedAt, String(remoteUpdatedAt))
            localStorage.setItem(K.lastRemote, String(remoteUpdatedAt))
            await this.reloadStores()
          } else if (localChanged) {
            // 只有本地变了 → 上传
            payload.updatedAt = localUpdatedAt
            await updateGist(this.token, this.gistId, payload)
            localStorage.setItem(K.lastRemote, String(localUpdatedAt))
          }
          // else: 无变化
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
