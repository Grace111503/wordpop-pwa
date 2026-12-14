// 图片压缩：入库前压到 ≤1024px JPEG，避免 IndexedDB 存原图撑爆配额

/** 压缩单个图片文件，返回 Blob（jpeg, ≤maxSize 长边） */
export async function compressImage(file, maxSize = 1024, quality = 0.82) {
  let src = null
  let w = 0
  let h = 0

  if (typeof createImageBitmap === 'function') {
    try {
      src = await createImageBitmap(file)
      w = src.width
      h = src.height
    } catch {
      src = null
    }
  }
  if (!src) {
    // 老浏览器兜底：Image + objectURL
    const url = URL.createObjectURL(file)
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image()
        el.onload = () => resolve(el)
        el.onerror = reject
        el.src = url
      })
      src = img
      w = img.naturalWidth
      h = img.naturalHeight
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  const scale = Math.min(1, maxSize / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))
  canvas.getContext('2d').drawImage(src, 0, 0, canvas.width, canvas.height)
  if (src.close) src.close()

  return await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
}

// Blob → 预览 URL 缓存（按 key 复用，避免重复 createObjectURL）
const urlCache = new Map()

export function getBlobUrl(key, blob) {
  if (!blob) return ''
  if (!urlCache.has(key)) {
    urlCache.set(key, URL.createObjectURL(blob))
  }
  return urlCache.get(key)
}

export function evictBlobUrl(key) {
  const url = urlCache.get(key)
  if (url) {
    URL.revokeObjectURL(url)
    urlCache.delete(key)
  }
}
